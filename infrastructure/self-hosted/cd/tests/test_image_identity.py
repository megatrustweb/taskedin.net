"""OCI graph proofs bind stored/config/expanded layer identities before image load."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from contract import Rejected
from host import Host
from image_archive import validate_images
from image_fixture import image_fixture
from test_boundary import COMMIT, fixture


class ImageIdentityTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.addCleanup(self.temporary.cleanup)

    def proof(self, **options):
        manifest, data, native, diff_ids = image_fixture(**options)
        path = self.root / "images.tar.gz"
        path.write_bytes(data)
        return manifest, validate_images(path, manifest), native, diff_ids

    def test_direct_and_index_targets_produce_bounded_native_identity_proofs(self):
        for nested in (False, True):
            manifest, proof, native, diff_ids = self.proof(nested=nested)
            self.assertIsInstance(proof, int)
            self.assertTrue(hasattr(proof, "identities"), "validated images must retain their cryptographic identity proof")
            for service in manifest["images"]:
                identity = proof.identities[service]
                self.assertEqual(identity.config_id, manifest["images"][service]["id"])
                self.assertEqual(identity.native_ids, frozenset(native[service]))
                self.assertEqual(identity.diff_ids, diff_ids[service])

    def test_rejects_wrong_expanded_layer_digest_even_when_all_stored_hashes_match(self):
        with self.assertRaisesRegex(Rejected, "layer|Diff|rootfs"):
            self.proof(wrong_diff=True)

    def test_oci_annotations_cannot_bind_one_allowed_tag_to_another_allowed_config(self):
        with self.assertRaisesRegex(Rejected, "tag|annotation"):
            self.proof(wrong_annotation=True)

    def test_rejects_layer_descriptor_size_lies(self):
        with self.assertRaisesRegex(Rejected, "size|layer"):
            self.proof(wrong_size=True)

    def test_nested_manifest_annotations_cannot_introduce_a_different_allowed_tag(self):
        with self.assertRaisesRegex(Rejected, "tag|annotation"):
            self.proof(nested=True, child_wrong_annotation=True)

    def test_additional_platform_targets_are_rejected(self):
        with self.assertRaisesRegex(Rejected, "platform"):
            self.proof(nested=True, extra_platform=True)

    def test_classic_empty_images_accept_null_rootfs_layers_but_not_unproven_native_ids(self):
        manifest, data, *_ = fixture()
        path = self.root / "classic.tar.gz"
        path.write_bytes(data)
        proof = validate_images(path, manifest)
        responses = {service: {"Id": image["id"], "RepoTags": [image["tag"]], "Os": "linux",
            "Architecture": "amd64", "Revision": COMMIT, "RootFS": {"Type": "layers", "Layers": None}}
            for service, image in manifest["images"].items()}
        host = Host(command=lambda arguments, **_kwargs: json.dumps(responses[arguments[-1].split("/")[-1].split(":")[0]]))
        self.assertEqual(host.loaded_images(manifest, proof), {key: value["id"] for key, value in manifest["images"].items()})
        responses["api"]["Id"] = "sha256:" + "f" * 64
        with self.assertRaises(Rejected):
            host.loaded_images(manifest, proof)

    def test_host_accepts_only_native_ids_proven_by_archive_and_returns_immutable_selection(self):
        manifest, proof, native, diff_ids = self.proof(nested=True)
        selected = {service: sorted(native[service] - {image["id"]})[0]
                    for service, image in manifest["images"].items()}
        responses = {service: {"Id": selected[service], "RepoTags": [image["tag"]],
                     "Os": "linux", "Architecture": "amd64", "Revision": COMMIT,
                     "RootFS": {"Type": "layers", "Layers": list(diff_ids[service])}}
                     for service, image in manifest["images"].items()}
        def command(arguments, **_options):
            service = arguments[-1].split("/")[-1].split(":")[0]
            return json.dumps(responses[service])
        host = Host(command=command)
        self.assertEqual(host.loaded_images(manifest, proof), selected)
        responses["api"]["Id"] = "sha256:" + "f" * 64
        with self.assertRaises(Rejected):
            host.loaded_images(manifest, proof)
        responses["api"]["Id"] = selected["api"]
        responses["api"]["RootFS"]["Layers"] = ["sha256:" + "0" * 64]
        with self.assertRaises(Rejected):
            host.loaded_images(manifest, proof)

    def test_description_cli_discovers_only_safe_config_ids_and_expanded_bytes(self):
        manifest, data, *_ = image_fixture(nested=True)
        path = self.root / "images.tar.gz"
        path.write_bytes(data)
        script = Path(__file__).resolve().parents[1] / "describe_images.py"
        result = subprocess.run([sys.executable, "-I", str(script), "--archive", str(path), "--commit", COMMIT],
                                capture_output=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr)
        description = json.loads(result.stdout)
        self.assertEqual(set(description), {"configIds", "expandedBytes"})
        self.assertEqual(description["configIds"], {service: image["id"] for service, image in manifest["images"].items()})
        self.assertGreater(description["expandedBytes"], 100)
        self.assertNotIn(b"Labels", result.stdout)
        self.assertEqual(result.stderr, b"")


if __name__ == "__main__":
    unittest.main()
