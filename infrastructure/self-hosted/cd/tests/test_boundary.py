"""Hostile-input regressions; all archives and streams are real standard-library objects."""
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from contract import Rejected, parse_command, validate_manifest
from archives import receive, unpack_outer, extract_source
from image_archive import validate_images

COMMIT = "a" * 40
SERVICES = ("public", "admin", "api", "worker", "bootstrap")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def tar_bytes(files, compressed=False):
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode="w:gz" if compressed else "w:") as archive:
        for name, value in files.items():
            member = tarfile.TarInfo(name)
            if isinstance(value, tarfile.TarInfo):
                archive.addfile(value)
            else:
                member.size = len(value)
                archive.addfile(member, io.BytesIO(value))
    return output.getvalue()


def fixture(revision=COMMIT, extra_tags=False):
    files, images, records = {}, {}, []
    for service in SERVICES:
        config = json.dumps({"os": "linux", "architecture": "amd64", "config": {
            "Labels": {"org.opencontainers.image.revision": revision}, "Cmd": [service]
        }, "rootfs": {"type": "layers", "diff_ids": []}}).encode()
        identity = digest(config)
        name = f"{identity}.json"
        tag = f"taskedin-staging/{service}:{COMMIT}"
        files[name] = config
        images[service] = {"tag": tag, "id": f"sha256:{identity}"}
        records.append({"Config": name, "RepoTags": [tag], "Layers": []})
    if extra_tags:
        records[0]["RepoTags"].append("unauthorized/image:latest")
    files["manifest.json"] = json.dumps(records).encode()
    image_data = tar_bytes(files, True)
    source_data = tar_bytes({"package.json": b"{}"}, True)
    manifest = {"schemaVersion": 1, "commit": COMMIT, "runNumber": 5,
                "imagesArchive": {"size": len(image_data), "sha256": digest(image_data)},
                "sourceArchive": {"size": len(source_data), "sha256": digest(source_data)},
                "images": images}
    outer = tar_bytes({"manifest.json": json.dumps(manifest).encode(),
                       "images.tar.gz": image_data, "source.tar.gz": source_data})
    return manifest, image_data, source_data, outer


class BoundaryTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)

    def tearDown(self):
        self.directory.cleanup()

    def test_only_fixed_command_and_full_identities_are_accepted(self):
        self.assertEqual(parse_command(f"deploy 10240 {COMMIT} {'b' * 64}"),
                         (10240, COMMIT, "b" * 64))
        for command in ("", "bash", f"deploy 0 {COMMIT} {'b' * 64}",
                        f"deploy 10240 {COMMIT[:7]} {'b' * 64}",
                        f"deploy 10240 {COMMIT} {'b' * 64};id",
                        f"deploy 10240 {COMMIT} {'b' * 64}\n",
                        f"deploy 999999999999 {COMMIT} {'b' * 64}"):
            with self.subTest(command=command), self.assertRaises(Rejected):
                parse_command(command)

    def test_manifest_rejects_unknown_keys_targets_tags_and_boolean_run(self):
        manifest, *_ = fixture()
        validate_manifest(manifest, COMMIT)
        for change in ({"shell": "id"}, {"runNumber": True}, {"commit": "b" * 40},
                       {"images": {**manifest["images"], "postgres": manifest["images"]["api"]}}):
            with self.subTest(change=change), self.assertRaises(Rejected):
                validate_manifest({**manifest, **change}, COMMIT)
        manifest["images"]["api"]["tag"] = "postgres:latest"
        with self.assertRaises(Rejected):
            validate_manifest(manifest, COMMIT)

    def test_receive_rejects_short_extra_oversized_and_tampered_input(self):
        data = b"archive"
        for stream, size, checksum in ((data[:-1], 7, digest(data)),
                                       (data + b"x", 7, digest(data)),
                                       (data, 7, "0" * 64), (data, 8, digest(data))):
            with self.subTest(size=size, stream=stream), self.assertRaises(Rejected):
                receive(io.BytesIO(stream), self.root / "artifact", size, checksum, limit=7)
            self.assertFalse((self.root / "artifact").exists())
        receive(io.BytesIO(data), self.root / "artifact", 7, digest(data), limit=7)
        self.assertEqual((self.root / "artifact").read_bytes(), data)

    def test_outer_members_and_nested_checksums_are_enforced(self):
        manifest, _, _, outer = fixture()
        package = self.root / "package.tar"
        package.write_bytes(outer)
        target = self.root / "valid"
        target.mkdir()
        self.assertEqual(unpack_outer(package, target, COMMIT), manifest)
        wrong = tar_bytes({"manifest.json": json.dumps(manifest).encode(),
                           "images.tar.gz": b"tampered", "source.tar.gz": b"bad"})
        package.write_bytes(wrong)
        invalid = self.root / "invalid"
        invalid.mkdir()
        with self.assertRaises(Rejected):
            unpack_outer(package, invalid, COMMIT)

    def test_outer_rejects_traversal_links_devices_and_duplicate_members(self):
        for name, kind in (("../escape", tarfile.REGTYPE), ("/escape", tarfile.REGTYPE),
                           ("images.tar.gz", tarfile.SYMTYPE),
                           ("images.tar.gz", tarfile.LNKTYPE),
                           ("images.tar.gz", tarfile.CHRTYPE)):
            member = tarfile.TarInfo(name)
            member.type, member.linkname = kind, "/etc/passwd"
            package = self.root / "package.tar"
            package.write_bytes(tar_bytes({name: member}))
            destination = self.root / str(kind)
            destination.mkdir(exist_ok=True)
            with self.subTest(name=name, kind=kind), self.assertRaises(Rejected):
                unpack_outer(package, destination, COMMIT)
        self.assertFalse((self.root / "escape").exists())

    def test_source_never_extracts_links_or_escaping_names(self):
        for name in ("../escape", "apps/../../escape", "C:/escape", "apps\\escape"):
            source = self.root / "source.tar.gz"
            source.write_bytes(tar_bytes({name: b"bad"}, True))
            with self.subTest(name=name), self.assertRaises(Rejected):
                extract_source(source, self.root / "source")
        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.CHRTYPE):
            member = tarfile.TarInfo("apps/link")
            member.type, member.linkname = kind, "/etc/passwd"
            source.write_bytes(tar_bytes({member.name: member}, True))
            with self.subTest(kind=kind), self.assertRaises(Rejected):
                extract_source(source, self.root / "source")

    def test_source_expansion_and_entry_limits_are_enforced(self):
        source = self.root / "source.tar.gz"
        source.write_bytes(tar_bytes({"apps/a": b"x" * 100, "apps/b": b"b"}, True))
        for limits in ({"byte_limit": 99}, {"member_limit": 1}):
            with self.subTest(limits=limits), self.assertRaises(Rejected):
                extract_source(source, self.root / "source", **limits)

    def test_image_archive_requires_exact_tags_configs_platform_and_revision(self):
        for revision, extra in ((COMMIT, False), ("b" * 40, False), (COMMIT, True)):
            manifest, data, *_ = fixture(revision, extra)
            path = self.root / "images.tar.gz"
            path.write_bytes(data)
            if revision == COMMIT and not extra:
                validate_images(path, manifest)
            else:
                with self.subTest(revision=revision, extra=extra), self.assertRaises(Rejected):
                    validate_images(path, manifest)

    def test_image_archive_rejects_config_digest_lies(self):
        manifest, data, *_ = fixture()
        manifest["images"]["api"]["id"] = "sha256:" + "0" * 64
        path = self.root / "images.tar.gz"
        path.write_bytes(data)
        with self.assertRaises(Rejected):
            validate_images(path, manifest)

    def test_source_rejects_nonzero_data_hidden_after_tar_terminator(self):
        import gzip
        source = self.root / "source.tar.gz"
        source.write_bytes(gzip.compress(tar_bytes({"package.json": b"{}"}) + b"hidden script"))
        with self.assertRaises(Rejected):
            extract_source(source, self.root / "source")

    def test_nested_tar_requires_both_zero_terminator_blocks(self):
        import gzip
        source = self.root / "source.tar.gz"
        # One 512-byte file header plus one padded content block; no tar terminator.
        source.write_bytes(gzip.compress(tar_bytes({"package.json": b"{}"})[:1024]))
        with self.assertRaises(Rejected):
            extract_source(source, self.root / "source")

    def test_duplicate_outer_member_cannot_replace_verified_bytes(self):
        output = io.BytesIO()
        with tarfile.open(fileobj=output, mode="w:") as archive:
            for value in (b"first", b"second"):
                member = tarfile.TarInfo("images.tar.gz")
                member.size = len(value)
                archive.addfile(member, io.BytesIO(value))
        package = self.root / "duplicate.tar"
        package.write_bytes(output.getvalue())
        with self.assertRaises(Rejected):
            unpack_outer(package, self.root, COMMIT)

    def test_image_expansion_limit_is_checked_before_load(self):
        manifest, data, *_ = fixture()
        source = self.root / "images.tar.gz"
        source.write_bytes(data)
        with self.assertRaises(Rejected):
            validate_images(source, manifest, byte_limit=1)

    def test_single_platform_oci_index_cannot_add_an_unapproved_tag(self):
        manifest, old_data, *_ = fixture()
        files, records, descriptors = {}, [], []
        with tarfile.open(fileobj=io.BytesIO(old_data), mode="r:gz") as archive:
            for service in SERVICES:
                image = manifest["images"][service]
                config = archive.extractfile(image["id"][7:] + ".json").read()
                config_name = "blobs/sha256/" + digest(config)
                files[config_name] = config
                value = json.dumps({"schemaVersion": 2, "mediaType": "application/vnd.oci.image.manifest.v1+json",
                                    "config": {"mediaType": "application/vnd.oci.image.config.v1+json",
                                               "digest": image["id"], "size": len(config)}, "layers": []}).encode()
                files["blobs/sha256/" + digest(value)] = value
                descriptors.append({"mediaType": "application/vnd.oci.image.manifest.v1+json",
                                    "digest": "sha256:" + digest(value), "size": len(value),
                                    "annotations": {"io.containerd.image.name": "docker.io/" + image["tag"],
                                                    "org.opencontainers.image.ref.name": COMMIT}})
                records.append({"Config": config_name, "RepoTags": [image["tag"]], "Layers": []})
        files["manifest.json"] = json.dumps(records).encode()
        path = self.root / "oci.tar.gz"
        for tag in ("docker.io/" + manifest["images"]["public"]["tag"], "evil/image:latest"):
            descriptors[0]["annotations"]["io.containerd.image.name"] = tag
            files["index.json"] = json.dumps({"schemaVersion": 2, "manifests": descriptors}).encode()
            data = tar_bytes(files, True)
            path.write_bytes(data)
            manifest["imagesArchive"] = {"size": len(data), "sha256": digest(data)}
            if tag == "evil/image:latest":
                with self.assertRaises(Rejected):
                    validate_images(path, manifest)
            else:
                self.assertGreater(validate_images(path, manifest), 100)

    def test_nested_compressed_image_layer_cannot_bypass_expansion_limit(self):
        import gzip
        manifest, old_data, *_ = fixture()
        with tarfile.open(fileobj=io.BytesIO(old_data), mode="r:gz") as archive:
            files = {member.name: archive.extractfile(member).read() for member in archive}
        bomb = gzip.compress(b"x" * 100000)
        name = "blobs/sha256/" + digest(bomb)
        files[name] = bomb
        records = json.loads(files["manifest.json"])
        records[0]["Layers"].append(name)
        files["manifest.json"] = json.dumps(records).encode()
        path = self.root / "nested.tar.gz"
        path.write_bytes(tar_bytes(files, True))
        with self.assertRaises(Rejected):
            validate_images(path, manifest, byte_limit=10000)


if __name__ == "__main__":
    unittest.main()
