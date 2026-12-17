"""Unprivileged archive verifier for the exact portable docker-save contract."""
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from contract import Rejected, decode_json, require, validate_manifest
from image_archive import validate_images


def verify():
    require(len(sys.argv) == 4, "Usage: verify_artifact.py manifest.json images.tar.gz commit")
    path, images = Path(sys.argv[1]), Path(sys.argv[2])
    require(path.stat().st_size <= 65536, "Manifest exceeds limit")
    manifest = validate_manifest(decode_json(path.read_bytes()), sys.argv[3])
    require(images.stat().st_size == manifest["imagesArchive"]["size"], "Image archive size mismatch")
    with images.open("rb") as source:
        require(hashlib.file_digest(source, "sha256").hexdigest() == manifest["imagesArchive"]["sha256"],
                "Image archive checksum mismatch")
    expanded = validate_images(images, manifest)
    print(json.dumps({"commit": manifest["commit"], "images": 5, "expandedImageBytes": expanded}))


if __name__ == "__main__":
    try:
        verify()
    except (Rejected, OSError) as error:
        print("Artifact verification failed: " + (str(error) if isinstance(error, Rejected) else "file access error"))
        sys.exit(1)
