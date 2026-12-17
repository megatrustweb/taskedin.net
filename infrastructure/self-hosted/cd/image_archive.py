"""Bounded Docker/OCI save validation before the daemon receives uploaded bytes."""
import gzip
import hashlib
import tarfile

from archives import CHUNK, members, streamed_tar
from contract import Rejected, decode_json, hex_string, require
from image_identity import (CONFIG_TYPES, INDEX_TYPES, MANIFEST_TYPES, StoredFile, ValidatedImages,
                            build_identities, descriptor_name, index_descriptors, nested_descriptors, saved_records)


class HashReader:
    def __init__(self, source):
        self.source, self.checksum = source, hashlib.sha256()

    def read(self, size=-1):
        data = self.source.read(size)
        self.checksum.update(data)
        return data


class PrefixReader:
    def __init__(self, prefix, source):
        self.prefix, self.source = prefix, source

    def read(self, size=-1):
        require(type(size) is int and size >= 0, "Unbounded image read is forbidden")
        result, self.prefix = self.prefix[:size], self.prefix[size:]
        return result + self.source.read(size - len(result))


def scan_member(source, capture, expanded_limit):
    reader, captured, expanded, diff = HashReader(source), bytearray(), 0, hashlib.sha256()
    prefix = reader.read(4)
    require(prefix != b"\x28\xb5\x2f\xfd", "Zstandard image layers are unsupported")
    stream = PrefixReader(prefix, reader)
    compressed = prefix[:2] == b"\x1f\x8b"
    require(not compressed or not capture, "Compressed image metadata is unsupported")
    selected = gzip.GzipFile(fileobj=stream, mode="rb") if compressed else stream
    try:
        while data := selected.read(CHUNK):
            expanded += len(data)
            require(expanded <= expanded_limit, "Expanded image layers exceed limit")
            diff.update(data)
            if capture:
                captured.extend(data)
    finally:
        if compressed:
            selected.close()
    return "sha256:" + reader.checksum.hexdigest(), captured, expanded, "sha256:" + diff.hexdigest()


def inspect_images(path, commit, byte_limit=16 * 1024**3, member_limit=50000):
    require(hex_string(commit, 40), "Invalid expected image revision")
    files, metadata, metadata_bytes, expanded_total = {}, {}, 0, 0
    try:
        with streamed_tar(path, byte_limit, member_limit) as archive:
            for member in members(archive, byte_limit, member_limit):
                if member.isdir():
                    continue
                capture = member.name.endswith(".json") or member.name in ("repositories", "oci-layout")
                if capture:
                    require(member.size <= 1024**2, "Image metadata too large")
                    metadata_bytes += member.size
                    require(metadata_bytes <= 16 * 1024**2, "Combined image metadata exceeds limit")
                identity, captured, expanded, diff_id = scan_member(archive.extractfile(member), capture, byte_limit - expanded_total)
                expanded_total += expanded
                if member.name.startswith("blobs/sha256/"):
                    require(member.name == "blobs/" + identity.replace(":", "/"), "Image blob digest mismatch")
                files[member.name] = StoredFile(identity, member.size, diff_id)
                if capture:
                    metadata[member.name] = decode_json(captured)
        records = saved_records(metadata, files, commit)
        descriptors = index_descriptors(metadata, files)
        selected = {record["config"] for record in records.values()}
        selected.update(descriptor_name(value, files, MANIFEST_TYPES | INDEX_TYPES) for value in descriptors)

        def load_metadata(names):
            nonlocal metadata_bytes
            pending = set(names) - metadata.keys()
            if not pending:
                return
            for name in pending:
                require(files[name].size <= 1024**2, "Image metadata too large")
                metadata_bytes += files[name].size
            require(metadata_bytes <= 16 * 1024**2, "Combined image metadata exceeds limit")
            with streamed_tar(path, byte_limit, member_limit) as archive:
                for member in archive:
                    if member.name in pending:
                        require(member.isfile(), "Invalid image configuration")
                        metadata[member.name] = decode_json(archive.extractfile(member).read())
            require(pending <= metadata.keys(), "Missing image metadata")

        load_metadata(selected)
        children = nested_descriptors(descriptors, metadata, files)
        load_metadata(descriptor_name(value, files, MANIFEST_TYPES) for value in children)
        identities = build_identities(records, descriptors, metadata, files, commit)
        if "repositories" in metadata:
            repositories = metadata["repositories"]
            require(isinstance(repositories, dict) and all(isinstance(value, dict) for value in repositories.values()),
                    "Invalid saved repositories")
            actual = {f"{name}:{tag}" for name, values in repositories.items() for tag in values}
            require(actual == records.keys(), "Unexpected legacy image tags")
        with path.open("rb") as source:
            checksum = hashlib.file_digest(source, "sha256").hexdigest()
        return ValidatedImages(expanded_total, commit, identities, path, checksum)
    except (tarfile.TarError, EOFError, OSError, KeyError, TypeError) as error:
        raise Rejected("Invalid saved image archive") from error


def validate_images(path, manifest, byte_limit=16 * 1024**3, member_limit=50000):
    proof = inspect_images(path, manifest["commit"], byte_limit, member_limit)
    require(proof.matches(manifest), "Saved config digest or archive identity mismatch")
    return proof
