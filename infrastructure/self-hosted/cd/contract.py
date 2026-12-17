"""Strict data contract shared by the unprivileged transport and root controller."""
import json
import re

SERVICES = ("public", "admin", "api", "worker", "bootstrap")
APPS = ("public", "admin", "api", "worker")
MAX_UPLOAD = 4 * 1024**3
MAX_SOURCE = 128 * 1024**2
SOURCE_EXPANDED_LIMIT = 512 * 1024**2
SOURCE_ENTRY_LIMIT = 50000
SOURCE_DEPTH_LIMIT = 32
SOURCE_ENTRY_DISK_BYTES = 4096


class Rejected(Exception):
    """A safe, nonsecret rejection reason."""


def require(condition, message):
    if not condition:
        raise Rejected(message)


def exact_keys(value, keys):
    require(isinstance(value, dict) and set(value) == set(keys), "Unsupported object keys")


def hex_string(value, size):
    return isinstance(value, str) and re.fullmatch(r"[0-9a-f]{%d}" % size, value) is not None


def parse_command(command):
    require(isinstance(command, str), "Deployment command required")
    match = re.fullmatch(r"deploy ([1-9][0-9]{0,9}) ([0-9a-f]{40}) ([0-9a-f]{64})", command)
    require(match is not None, "Denied SSH command")
    size = int(match[1])
    require(10240 <= size <= MAX_UPLOAD and size % 512 == 0, "Upload size outside allowed range")
    return size, match[2], match[3]


def decode_json(raw):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            require(key not in result, "Duplicate JSON key")
            result[key] = value
        return result
    try:
        return json.loads(raw, object_pairs_hook=unique,
                          parse_constant=lambda _: (_ for _ in ()).throw(Rejected("Invalid JSON number")))
    except (ValueError, UnicodeError, RecursionError) as error:
        raise Rejected("Invalid JSON") from error


def archive_identity(value, maximum):
    exact_keys(value, ("size", "sha256"))
    require(type(value["size"]) is int and 0 < value["size"] <= maximum,
            "Archive size outside allowed range")
    require(hex_string(value["sha256"], 64), "Invalid archive checksum")


def validate_manifest(value, commit):
    exact_keys(value, ("schemaVersion", "commit", "runNumber", "imagesArchive", "sourceArchive", "images"))
    require(type(value["schemaVersion"]) is int and value["schemaVersion"] == 1, "Unsupported manifest schema")
    require(value["commit"] == commit and hex_string(commit, 40), "Manifest commit mismatch")
    require(type(value["runNumber"]) is int and 0 < value["runNumber"] <= 2**53 - 1,
            "Invalid workflow run number")
    archive_identity(value["imagesArchive"], MAX_UPLOAD)
    if value["sourceArchive"] is not None:
        archive_identity(value["sourceArchive"], MAX_SOURCE)
    exact_keys(value["images"], SERVICES)
    for service, image in value["images"].items():
        exact_keys(image, ("tag", "id"))
        require(image["tag"] == f"taskedin-staging/{service}:{commit}", "Unexpected image tag")
        require(isinstance(image["id"], str) and image["id"].startswith("sha256:") and
                hex_string(image["id"][7:], 64), "Invalid image identity")
    require(len({image["id"] for image in value["images"].values()}) == 5, "Image identities must be distinct")
    return value
