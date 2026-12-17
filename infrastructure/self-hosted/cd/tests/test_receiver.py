"""Execute the actual CLI deny path without touching any privileged host configuration."""
import os
import json
from pathlib import Path
import subprocess
import sys
import unittest
import tempfile

from test_boundary import fixture


class ReceiverTests(unittest.TestCase):
    def test_producer_verifier_rejects_nonportable_image_identity(self):
        manifest, images, *_ = fixture()
        script = Path(__file__).resolve().parents[1] / "verify_artifact.py"
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "images.tar.gz").write_bytes(images)
            for valid in (True, False):
                if not valid:
                    manifest["images"]["api"]["id"] = "sha256:" + "0" * 64
                (root / "manifest.json").write_text(json.dumps(manifest))
                result = subprocess.run([sys.executable, "-I", str(script), str(root / "manifest.json"),
                                         str(root / "images.tar.gz"), manifest["commit"]],
                                        capture_output=True, timeout=10)
                self.assertEqual(result.returncode, 0 if valid else 1)

    def test_denied_original_command_exits_without_trace_or_secret_output(self):
        script = Path(__file__).resolve().parents[1] / "main.py"
        result = subprocess.run([sys.executable, "-I", str(script), "receive"],
                                env={**os.environ, "SSH_ORIGINAL_COMMAND": "bash; printenv SECRET_SENTINEL",
                                     "SECRET_SENTINEL": "must-never-print"},
                                input=b"", capture_output=True, timeout=5)
        self.assertEqual(result.returncode, 1)
        self.assertIn(b"Denied SSH command", result.stdout)
        self.assertNotIn(b"must-never-print", result.stdout + result.stderr)
        self.assertEqual(result.stderr, b"")


if __name__ == "__main__":
    unittest.main()
