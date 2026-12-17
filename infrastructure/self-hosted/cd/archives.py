"""Bounded archive handling. No tar extraction APIs or uploaded executables are used."""
from contextlib import contextmanager
import gzip
import hashlib
from pathlib import PurePosixPath
import re
import tarfile

from contract import (MAX_UPLOAD, SOURCE_DEPTH_LIMIT, SOURCE_ENTRY_LIMIT, SOURCE_EXPANDED_LIMIT,
                      Rejected, decode_json, require, validate_manifest)
from tar_guard import MAX_TAR_PADDING_BYTES, TarGuardReader

CHUNK = 1024 * 1024


@contextmanager
def guarded_tar(source, byte_limit, member_limit):
    stream = TarGuardReader(source, byte_limit, member_limit)
    with tarfile.open(fileobj=stream, mode="r|") as archive:
        yield archive
        require(archive.fileobj.tell() - archive.offset >= 512, "Missing tar terminator")
        padding = 0
        while data := archive.fileobj.read(CHUNK):
            padding += len(data)
            require(padding <= MAX_TAR_PADDING_BYTES and not any(data), "Unexpected trailing archive data")
        require(padding >= 512 and padding % 512 == 0, "Truncated tar terminator")


@contextmanager
def streamed_tar(path, byte_limit, member_limit):
    with gzip.open(path, "rb") as source, guarded_tar(source, byte_limit, member_limit) as archive:
        yield archive


def safe_name(name):
    require(isinstance(name, str) and 0 < len(name) <= 4096, "Invalid archive name")
    path = PurePosixPath(name)
    require(not path.is_absolute() and "\\" not in name and ":" not in name and
            not re.search(r"[\x00-\x1f\x7f]", name) and
            all(part not in ("", ".", "..") for part in name.rstrip("/").split("/")),
            "Unsafe archive path")
    return path


def copy_bounded(source, target, size):
    checksum = hashlib.sha256()
    remaining = size
    while remaining:
        data = source.read(min(CHUNK, remaining))
        require(data, "Truncated archive data")
        target.write(data)
        checksum.update(data)
        remaining -= len(data)
    return checksum.hexdigest()


def receive(stream, destination, size, checksum, limit=MAX_UPLOAD):
    require(type(size) is int and 0 < size <= limit, "Upload exceeds limit")
    try:
        with destination.open("xb") as output:
            actual = copy_bounded(stream, output, size)
            require(not stream.read(1), "Unexpected trailing upload data")
            require(actual == checksum, "Upload checksum mismatch")
    except BaseException:
        destination.unlink(missing_ok=True)
        raise


def members(archive, byte_limit, member_limit):
    seen, total = set(), 0
    for member in archive:
        safe_name(member.name)
        name = member.name.rstrip("/")
        require(name not in seen and not member.pax_headers, "Duplicate member or unsupported tar metadata")
        require(member.isfile() or member.isdir(), "Archive links and special files are forbidden")
        require(not member.linkname and member.size >= 0, "Invalid archive member")
        total += member.size
        seen.add(name)
        require(len(seen) <= member_limit and total <= byte_limit, "Expanded archive exceeds limit")
        yield member


def unpack_outer(path, destination, commit):
    try:
        names, metadata = set(), None
        with path.open("rb") as raw, guarded_tar(raw, MAX_UPLOAD, 3) as archive:
            for member in members(archive, MAX_UPLOAD, 3):
                require(member.isfile() and member.name in {"manifest.json", "images.tar.gz", "source.tar.gz"},
                        "Unexpected outer archive member")
                require(member.size <= (65536 if member.name == "manifest.json" else MAX_UPLOAD),
                        "Outer member exceeds limit")
                source = archive.extractfile(member)
                if member.name == "manifest.json":
                    metadata = decode_json(source.read())
                else:
                    with (destination / member.name).open("xb") as output:
                        copy_bounded(source, output, member.size)
                names.add(member.name)
        require(path.stat().st_size % 512 == 0, "Truncated tar trailer")
        validate_manifest(metadata, commit)
        expected = {"manifest.json", "images.tar.gz"}
        if metadata["sourceArchive"] is not None:
            expected.add("source.tar.gz")
        require(names == expected, "Archive members do not match manifest")
        for name, identity in (("images.tar.gz", metadata["imagesArchive"]),
                               ("source.tar.gz", metadata["sourceArchive"])):
            if identity is not None:
                archive_path = destination / name
                require(archive_path.stat().st_size == identity["size"], "Nested archive size mismatch")
                with archive_path.open("rb") as source:
                    checksum = hashlib.file_digest(source, "sha256").hexdigest()
                require(checksum == identity["sha256"], "Nested archive checksum mismatch")
        return metadata
    except (tarfile.TarError, EOFError, OSError) as error:
        raise Rejected("Invalid outer archive") from error


def source_layout_entry(layout, member, member_limit):
    parts = safe_name(member.name).parts
    require(len(parts) <= SOURCE_DEPTH_LIMIT, "Source path exceeds depth limit")
    for length in range(1, len(parts) + 1):
        entry = parts[:length]
        kind = "directory" if length < len(parts) or member.isdir() else "file"
        require(entry not in layout or layout[entry] == kind, "Conflicting source paths")
        layout[entry] = kind
        require(len(layout) <= member_limit, "Source files and directories exceed limit")


def extract_source(path, destination, byte_limit=SOURCE_EXPANDED_LIMIT, member_limit=SOURCE_ENTRY_LIMIT):
    try:
        # Validate the complete stream before creating any files.
        layout = {}
        with streamed_tar(path, byte_limit, member_limit) as archive:
            for member in members(archive, byte_limit, member_limit):
                source_layout_entry(layout, member, member_limit)
                if member.isfile():
                    source = archive.extractfile(member)
                    while source.read(CHUNK):
                        pass
        destination.mkdir(mode=0o700)
        with streamed_tar(path, byte_limit, member_limit) as archive:
            for member in members(archive, byte_limit, member_limit):
                target = destination.joinpath(*safe_name(member.name).parts)
                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True, mode=0o700)
                else:
                    target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                    with target.open("xb") as output:
                        copy_bounded(archive.extractfile(member), output, member.size)
                    target.chmod(0o400)
    except (tarfile.TarError, EOFError, OSError) as error:
        raise Rejected("Invalid source archive") from error
