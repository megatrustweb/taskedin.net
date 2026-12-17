"""Durable app-only activation and compensating image/code rollback; never DB restore."""
import re
from pathlib import Path
import tempfile

from archives import extract_source
from contract import APPS, Rejected, decode_json, exact_keys, hex_string, require
from guard import clear_guard, owns_guard, write_guard
from storage import FileLock, atomic_json, atomic_write, select_release, sync_directory
from image_identity import ValidatedImages


def read_record(path):
    require(path.stat().st_size <= 65536, "Host state too large")
    return decode_json(path.read_bytes())


def successful(host, manifest, artifact_checksum):
    if not host.paths.success.exists():
        return False
    previous = read_record(host.paths.success)
    exact_keys(previous, ("runNumber", "commit", "artifactSha256"))
    if previous == {"runNumber": manifest["runNumber"], "commit": manifest["commit"],
                    "artifactSha256": artifact_checksum}:
        require(host.current_release().name == manifest["commit"], "Successful release no longer selected")
        return True
    require(type(previous["runNumber"]) is int and manifest["runNumber"] > previous["runNumber"],
            "Stale workflow run or changed artifact identity")
    return False


def prepare_release(host, manifest, artifact, checksum, native_ids):
    release = host.paths.releases / manifest["commit"]
    marker = {"commit": manifest["commit"], "artifactSha256": checksum}
    if release.exists():
        require((release / "delivery.json").exists() and read_record(release / "delivery.json") == marker,
                "Release path already belongs to another artifact")
        return release
    with tempfile.TemporaryDirectory(prefix=".prepare-", dir=host.paths.releases) as directory:
        staging = Path(directory)
        if manifest["sourceArchive"] is not None:
            extract_source(artifact / "source.tar.gz", staging / "source")
        infrastructure = staging / "infrastructure/self-hosted"
        infrastructure.mkdir(parents=True, mode=0o700)
        for name in ("compose.yml", "postgres-init.sql", "redis-entrypoint.sh"):
            # Only independently reviewed files enter existing backup/recovery paths.
            atomic_write(infrastructure / name, (host.paths.runtime / name).read_bytes())
        legacy = {"sourceCommit": manifest["commit"], "runtimeBuildCommit": manifest["commit"],
                  "sourceArchiveSha256": (manifest["sourceArchive"] or {"sha256": "0" * 64})["sha256"],
                  "runtimeArchiveSha256": manifest["imagesArchive"]["sha256"], "images": {
                      service: {"tag": image["tag"], "id": native_ids[service]}
                      for service, image in manifest["images"].items()}}
        atomic_json(staging / "release-manifest.json", legacy)
        atomic_json(staging / "delivery.json", marker)
        sync_directory(staging)
        staging.rename(release)
        sync_directory(host.paths.releases)
    return release


def override_bytes(manifest, native_ids):
    require(set(native_ids) == set(manifest["images"]) and all(isinstance(value, str) and
            value.startswith("sha256:") and hex_string(value[7:], 64) for value in native_ids.values()),
            "Invalid immutable native image selection")
    lines = ["services:"]
    for service in manifest["images"]:
        lines.extend([f"  {service}:", f'    image: "{native_ids[service]}"'])
    return ("\n".join(lines) + "\n").encode()


def restore_locked(host):
    if not host.paths.journal.exists():
        return False
    state = read_record(host.paths.journal)
    exact_keys(state, ("previousRelease", "previousOverride", "nextCommit", "runNumber", "artifactSha256"))
    require(isinstance(state["previousRelease"], str) and
            re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,100}", state["previousRelease"]) and
            state["previousRelease"] not in (".", "..") and hex_string(state["nextCommit"], 40) and
            isinstance(state["previousOverride"], str) and len(state["previousOverride"]) <= 32768,
            "Invalid activation recovery journal")
    has_guard = owns_guard(host.paths.pending, state["nextCommit"])
    # A completed release may have died immediately after the durable success record.
    identity = {key: state[key] for key in ("runNumber", "artifactSha256")}
    identity["commit"] = state["nextCommit"]
    if host.paths.success.exists() and read_record(host.paths.success) == identity:
        require(host.current_release().name == state["nextCommit"], "Committed activation selection changed")
        clear_guard(host.paths.pending, state["nextCommit"])
        host.paths.journal.unlink()
        sync_directory(host.paths.state)
        return True
    previous = host.paths.releases / state["previousRelease"]
    require(previous.is_dir() and not previous.is_symlink(), "Previous release is unavailable")
    if not has_guard:
        write_guard(host.paths.pending, state["nextCommit"])
    host.stop_migration(state["nextCommit"])
    # Stop every candidate writer before changing its image selection.
    host.compose("stop", "--timeout", "60", "api", "worker", timeout=150)
    atomic_write(host.paths.override, state["previousOverride"].encode())
    select_release(host.paths.current, previous)
    host.start_apps()
    host.healthy()
    clear_guard(host.paths.pending, state["nextCommit"])
    host.paths.journal.unlink()
    sync_directory(host.paths.state)
    return True


def recover(host):
    with FileLock(host.paths.deploy_lock, timeout=1):
        with FileLock(host.paths.backup_lock, timeout=1):
            return restore_locked(host)


def activate(host, manifest, artifact, checksum, *, validated_images=None):
    # Caller holds deployment lock throughout receipt/validation/activation.
    require(hex_string(checksum, 64), "Invalid artifact identity")
    if host.paths.journal.exists():
        with FileLock(host.paths.backup_lock, timeout=30):
            restore_locked(host)
    if successful(host, manifest, checksum):
        return "already-deployed"
    require(isinstance(validated_images, ValidatedImages) and
            validated_images.matches(manifest, artifact / "images.tar.gz"), "Verified image identity proof required")
    host.run(["/usr/bin/docker", "image", "load", "--input", str(artifact / "images.tar.gz")], timeout=600)
    native_ids = host.loaded_images(manifest, validated_images)
    release = prepare_release(host, manifest, artifact, checksum, native_ids)
    host.backup()  # Backup obtains its own lock; never invoke it while holding that lock.
    with FileLock(host.paths.backup_lock, timeout=30):
        require(not host.paths.pending.exists() and not host.paths.pending.is_symlink(),
                "Backup writer recovery remains pending")
        previous = host.current_release()
        require(host.paths.override.stat().st_size <= 32768, "Previous override exceeds limit")
        state = {"previousRelease": previous.name, "previousOverride": host.paths.override.read_text(),
                 "nextCommit": manifest["commit"], "runNumber": manifest["runNumber"], "artifactSha256": checksum}
        atomic_json(host.paths.journal, state)
        try:
            write_guard(host.paths.pending, manifest["commit"])
            host.compose("stop", "--timeout", "60", "api", "worker", timeout=150)
            atomic_write(host.paths.override, override_bytes(manifest, native_ids))
            host.migrate(manifest["commit"])
            select_release(host.paths.current, release)
            host.start_apps()
            host.healthy()
            atomic_json(host.paths.success, {"runNumber": manifest["runNumber"], "commit": manifest["commit"],
                                             "artifactSha256": checksum})
            clear_guard(host.paths.pending, manifest["commit"])
            host.paths.journal.unlink()
            sync_directory(host.paths.state)
        except BaseException:
            try:
                restore_locked(host)
            except BaseException as error:
                raise Rejected("Activation failed; durable rollback remains pending") from error
            raise
    # Warm-up is outside the activation rollback window. Even interruption must not
    # undo an already healthy, durably committed image selection.
    try:
        host.warm_public(manifest["commit"])
    except Exception:
        pass
    return "deployed"
