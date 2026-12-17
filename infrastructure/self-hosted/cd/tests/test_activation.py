"""Activation tests use real files and locks, faking only external host programs."""
import contextlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from activation import activate, recover
from contract import Rejected
from host import Host, Paths
from storage import FileLock, atomic_json, secure_path
from image_archive import validate_images
from image_fixture import image_fixture
from test_boundary import COMMIT, SERVICES, digest, fixture, tar_bytes


class Commands:
    def __init__(self, manifest):
        self.manifest, self.calls, self.failure = manifest, [], None
        self.native_ids, self.diff_ids = {}, {}

    def __call__(self, arguments, timeout=120, capture=False):
        self.calls.append(arguments)
        if arguments[1:3] == ["image", "inspect"]:
            service = arguments[-1].split("/")[-1].split(":")[0]
            image = self.manifest["images"][service]
            return json.dumps({"Id": self.native_ids.get(service, image["id"]), "RepoTags": [image["tag"]],
                                "Os": "linux", "Architecture": "amd64",
                                "RootFS": {"Type": "layers", "Layers": list(self.diff_ids.get(service, []))}, "Revision": COMMIT})
        if "prisma:migrate:deploy" in arguments and self.failure == "migration":
            raise Rejected("Migration failed")
        if arguments[1:3] == ["container", "inspect"]:
            if self.failure == "readiness":
                self.failure = None
                return "unhealthy"
            return "healthy"
        if "ps" in arguments:
            return "d" * 64
        return ""


class ActivationTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        root = Path(self.temporary.name)
        self.paths = Paths(state=root / "state", releases=root / "releases", current=root / "current",
                           config=root / "config", backup=root / "backup", operations=root / "operations")
        for path in (self.paths.state, self.paths.releases, self.paths.config, self.paths.backup,
                     self.paths.operations, self.paths.runtime):
            path.mkdir(parents=True, exist_ok=True)
        old = self.paths.releases / "old"
        old.mkdir()
        try:
            self.paths.current.symlink_to(old, target_is_directory=True)
        except OSError:
            self.skipTest("Symlink tests require Linux or Windows developer mode")
        self.old = old
        self.override = b'services:\n  api:\n    image: "sha256:old"\n'
        self.paths.override.write_bytes(self.override)
        for name in ("compose.yml", "postgres-init.sql", "redis-entrypoint.sh"):
            (self.paths.runtime / name).write_text("reviewed host file")
        self.manifest, images, source, _ = fixture()
        self.artifact = root / "artifact"
        self.artifact.mkdir()
        (self.artifact / "images.tar.gz").write_bytes(images)
        self.validated_images = validate_images(self.artifact / "images.tar.gz", self.manifest)
        (self.artifact / "source.tar.gz").write_bytes(source)
        self.commands = Commands(self.manifest)
        self.host = Host(self.paths, self.commands, warmer=lambda commit: {
            "version": 1, "commit": commit, "status": "warmed", "succeeded": 0, "failed": []})

    def tearDown(self):
        self.temporary.cleanup()

    def test_success_uses_backup_before_exact_migration_and_app_only_activation(self):
        result = activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        self.assertEqual(result, "deployed")
        self.assertEqual(self.paths.current.resolve().name, COMMIT)
        self.assertEqual(json.loads(self.paths.success.read_text())["runNumber"], 5)
        calls = self.commands.calls
        migration = next(call for call in calls if "prisma:migrate:deploy" in call)
        self.assertEqual(migration[-11:], ["run", "--rm", "--no-deps", "--pull", "never", "--name",
                                          "taskedin-staging-migrate-" + COMMIT, "bootstrap",
                                         "corepack", "pnpm", "prisma:migrate:deploy"])
        self.assertLess(next(i for i, call in enumerate(calls) if call[-1].endswith("backup-staging.sh")),
                        calls.index(migration))
        self.assertFalse(any("seed" in argument or argument in ("down", "reset")
                             for call in calls for argument in call))
        for call in calls:
            if "up" in call:
                self.assertEqual(call[-4:], ["public", "admin", "api", "worker"])
                self.assertIn("--no-deps", call)
        selected = self.paths.current.resolve()
        self.assertEqual((selected / "infrastructure/self-hosted/compose.yml").read_text(), "reviewed host file")
        self.assertFalse(self.paths.journal.exists())

    def test_warmup_runs_after_readiness_and_activation_commit_without_becoming_a_rollback_gate(self):
        events = []
        real_healthy = self.host.healthy
        def healthy():
            real_healthy()
            events.append("ready")
        def warm(commit):
            self.assertTrue(self.paths.success.exists())
            self.assertFalse(self.paths.journal.exists())
            self.assertEqual(commit, COMMIT)
            events.append("warm")
            raise RuntimeError("local warmup unavailable")
        self.host.healthy = healthy
        with patch.object(self.host, "warm_public", warm, create=True):
            self.assertEqual(activate(self.host, self.manifest, self.artifact, "e" * 64,
                                     validated_images=self.validated_images), "deployed")
        self.assertEqual(events, ["ready", "warm"])
        self.assertTrue(self.paths.success.exists())
        self.assertEqual(self.paths.current.resolve().name, COMMIT)

    def test_failed_readiness_never_runs_warmup(self):
        self.commands.failure = "readiness"
        with patch.object(self.host, "warm_public", create=True) as warm:
            with self.assertRaises(Rejected):
                activate(self.host, self.manifest, self.artifact, "e" * 64,
                         validated_images=self.validated_images)
        warm.assert_not_called()

    def test_failure_rolls_back_code_and_images_without_reverting_database(self):
        for failure in ("migration", "readiness"):
            with self.subTest(failure=failure):
                self.commands.failure = failure
                with self.assertRaises(Rejected):
                    activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
                self.assertEqual(self.paths.current.resolve(), self.old)
                self.assertEqual(self.paths.override.read_bytes(), self.override)
                self.assertFalse(self.paths.success.exists())
                self.assertFalse(self.paths.journal.exists())
                self.assertFalse(any("pg_restore" in call for call in self.commands.calls))

    def test_compose_and_backup_metadata_use_only_proven_host_native_ids(self):
        manifest, data, native, diff_ids = image_fixture(nested=True)
        (self.artifact / "images.tar.gz").write_bytes(data)
        proof = validate_images(self.artifact / "images.tar.gz", manifest)
        self.commands.manifest = manifest
        self.commands.native_ids = {service: sorted(values - {manifest["images"][service]["id"]})[0]
                                    for service, values in native.items()}
        self.commands.diff_ids = diff_ids
        activate(self.host, manifest, self.artifact, "e" * 64, validated_images=proof)
        override = self.paths.override.read_text()
        legacy = json.loads((self.paths.current.resolve() / "release-manifest.json").read_text())
        for service, selected in self.commands.native_ids.items():
            self.assertIn(selected, override)
            self.assertNotIn(manifest["images"][service]["id"], override)
            self.assertEqual(legacy["images"][service]["id"], selected)

    def test_missing_identity_proof_never_loads_images_or_stops_writers(self):
        with self.assertRaisesRegex(Rejected, "proof"):
            activate(self.host, self.manifest, self.artifact, "e" * 64)
        self.assertEqual(self.commands.calls, [])

    def test_successful_same_artifact_is_idempotent_but_stale_identity_is_denied(self):
        activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        self.commands.calls.clear()
        self.assertEqual(activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images), "already-deployed")
        self.assertEqual(self.commands.calls, [])
        for manifest, checksum in (({**self.manifest, "runNumber": 4}, "e" * 64),
                                   (self.manifest, "f" * 64)):
            with self.assertRaises(Rejected):
                activate(self.host, manifest, self.artifact, checksum, validated_images=self.validated_images)

    def test_pending_writer_state_cannot_resurrect_writers_during_activation(self):
        self.paths.pending.write_text("unrecovered")
        with self.assertRaises(Rejected):
            activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        self.assertEqual(self.paths.current.resolve(), self.old)
        self.assertFalse(any("prisma:migrate:deploy" in call for call in self.commands.calls))

    @unittest.skipUnless(sys.platform == "linux", "POSIX advisory lock")
    def test_backup_takes_its_own_lock_while_migration_excludes_writer_recovery(self):
        events = []
        commands = self.commands
        def command(arguments, **options):
            if arguments[-1].endswith("backup-staging.sh"):
                with FileLock(self.paths.backup_lock, timeout=0.01):
                    events.append("backup-can-lock")
            if "prisma:migrate:deploy" in arguments:
                events.append("guard-is-durable" if self.paths.pending.exists() and
                              self.paths.pending.read_text() == "taskedin-staging-cd-activation-v1\n" + COMMIT + "\n"
                              else "guard-is-missing")
                try:
                    with FileLock(self.paths.backup_lock, timeout=0.01):
                        events.append("recovery-was-allowed")
                except Rejected:
                    events.append("recovery-is-excluded")
            return commands(arguments, **options)
        self.host.run = command
        activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        self.assertEqual(events, ["backup-can-lock", "guard-is-durable", "recovery-is-excluded"])
        self.assertFalse(self.paths.pending.exists())

    def test_failed_rollback_keeps_durable_journal_and_does_not_advance_success(self):
        commands = self.commands
        self.commands.failure = "migration"
        def command(arguments, **options):
            if "up" in arguments:
                raise Rejected("Old services unavailable")
            return commands(arguments, **options)
        self.host.run = command
        with self.assertRaisesRegex(Rejected, "rollback remains pending"):
            activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        self.assertTrue(self.paths.journal.exists())
        self.assertFalse(self.paths.success.exists())
        self.assertEqual(self.paths.pending.read_text(), "taskedin-staging-cd-activation-v1\n" + COMMIT + "\n")

    def test_loaded_image_identity_mismatch_never_stops_writers(self):
        self.commands.manifest = json.loads(json.dumps(self.manifest))
        self.commands.manifest["images"]["api"]["id"] = "sha256:" + "0" * 64
        with self.assertRaises(Rejected):
            activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        self.assertFalse(any("stop" in call or "prisma:migrate:deploy" in call for call in self.commands.calls))

    def test_failed_source_preparation_does_not_poison_immutable_release_path(self):
        source = self.artifact / "source.tar.gz"
        previous = source.read_bytes()
        source.write_bytes(b"invalid source archive")
        invalid = {**self.manifest, "sourceArchive": {"size": 22, "sha256": digest(source.read_bytes())}}
        with self.assertRaises(Rejected):
            activate(self.host, invalid, self.artifact, "f" * 64, validated_images=self.validated_images)
        self.assertFalse((self.paths.releases / COMMIT).exists())
        source.write_bytes(previous)
        self.assertEqual(activate(self.host, self.manifest, self.artifact, "e" * 64, validated_images=self.validated_images), "deployed")

    def test_uploaded_compose_and_scripts_remain_inert_traceability_source(self):
        malicious = b"services:\n  api:\n    privileged: true\n"
        data = tar_bytes({"infrastructure/self-hosted/compose.yml": malicious,
                          "infrastructure/self-hosted/backup-staging.sh": b"exit 99\n"}, True)
        (self.artifact / "source.tar.gz").write_bytes(data)
        manifest = {**self.manifest, "sourceArchive": {"size": len(data), "sha256": digest(data)}}
        activate(self.host, manifest, self.artifact, "e" * 64, validated_images=self.validated_images)
        release = self.paths.current.resolve()
        self.assertEqual((release / "source/infrastructure/self-hosted/compose.yml").read_bytes(), malicious)
        self.assertEqual((release / "infrastructure/self-hosted/compose.yml").read_text(), "reviewed host file")
        for call in self.commands.calls:
            if "compose" in call:
                index = call.index("-f")
                self.assertEqual(call[index + 1], str(self.paths.runtime / "compose.yml"))
            self.assertFalse(any("/source/" in argument for argument in call))

    @unittest.skipUnless(sys.platform == "linux", "POSIX advisory lock")
    def test_concurrent_operation_is_rejected_with_bounded_lock(self):
        with FileLock(self.paths.deploy_lock, timeout=0.05):
            with self.assertRaises(Rejected):
                with FileLock(self.paths.deploy_lock, timeout=0.05):
                    pass

    @unittest.skipUnless(sys.platform == "linux", "POSIX ownership policy")
    def test_secure_paths_reject_symlink_ancestors_and_writable_directories(self):
        unsafe = self.paths.state / "unsafe"
        unsafe.mkdir(mode=0o777)
        unsafe.chmod(0o777)
        with self.assertRaises(Rejected):
            secure_path(unsafe)
        link = self.paths.state / "link"
        link.symlink_to(self.paths.config, target_is_directory=True)
        with self.assertRaises(Rejected):
            secure_path(link / "images.override.yml")

    def test_interrupted_journal_recovers_previous_selection_without_backup_or_migration(self):
        replacement = self.paths.releases / COMMIT
        replacement.mkdir()
        self.paths.current.unlink()
        self.paths.current.symlink_to(replacement, target_is_directory=True)
        self.paths.override.write_text("new override")
        atomic_json(self.paths.journal, {"previousRelease": "old", "previousOverride": self.override.decode(),
                                        "nextCommit": COMMIT, "runNumber": 5, "artifactSha256": "e" * 64})
        recover(self.host)
        self.assertEqual(self.paths.current.resolve(), self.old)
        self.assertEqual(self.paths.override.read_bytes(), self.override)
        self.assertFalse(self.paths.journal.exists())
        self.assertFalse(any("prisma:migrate:deploy" in call or call[-1].endswith("backup-staging.sh")
                             for call in self.commands.calls))


if __name__ == "__main__":
    unittest.main()
