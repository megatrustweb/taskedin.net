"""Validate fixed-size raw headers before tarfile can process extension payloads."""
import re
import tarfile

from contract import require

MAX_READ = 65536
BLOCK = 512
# Two zero blocks can straddle a 10 KiB record, leaving up to 21 zero blocks.
MAX_TAR_PADDING_BYTES = tarfile.RECORDSIZE + BLOCK


def header_size(field):
    if field[0] == 0x80:
        return int.from_bytes(field[1:], "big")
    value = field.rstrip(b"\0 ").lstrip(b" ")
    require(re.fullmatch(b"[0-7]*", value) is not None, "Unsupported tar numeric field")
    return int(value or b"0", 8)


class TarGuardReader:
    """A sequential tar filter whose buffer and underlying reads are always bounded.

    Only regular files and zero-size directories reach tarfile. GNU long names,
    PAX/global records, sparse files, links and devices are rejected from their
    first 512 bytes, before their declared data sizes can trigger parser reads.
    USTAR prefix fields support long paths without an extension record.
    """
    def __init__(self, source, byte_limit, member_limit):
        self.source, self.byte_limit, self.member_limit = source, byte_limit, member_limit
        self.stream_limit = byte_limit + member_limit * 1024 + MAX_TAR_PADDING_BYTES
        self.stream_bytes = self.payload_bytes = self.member_count = 0
        self.pending_header, self.data_left = b"", 0
        self.terminated, self.terminator_bytes = False, 0

    def raw_read(self, size):
        require(type(size) is int and size >= 0, "Unbounded tar read is forbidden")
        value = self.source.read(min(size, MAX_READ, self.stream_limit - self.stream_bytes + 1))
        self.stream_bytes += len(value)
        require(self.stream_bytes <= self.stream_limit, "Expanded tar stream exceeds limit")
        return value

    def validate_header(self, header):
        # Never call TarInfo.frombuf/fromtarfile here: those dispatch extension handlers.
        kind = header[156:157]
        require(kind in (b"\0", b"0", b"5"), "Tar extensions, links and special files are forbidden")
        require(header_size(header[148:156]) in tarfile.calc_chksums(header), "Invalid tar header checksum")
        require(not any(header[157:257]), "Tar links are forbidden")
        size = header_size(header[124:136])
        require(kind != b"5" or size == 0, "Directory payload is forbidden")
        self.member_count += 1
        self.payload_bytes += size
        require(self.member_count <= self.member_limit and self.payload_bytes <= self.byte_limit,
                "Expanded archive exceeds limit")
        self.data_left = ((size + BLOCK - 1) // BLOCK) * BLOCK

    def read(self, size):
        require(type(size) is int and size >= 0, "Unbounded tar read is forbidden")
        size = min(size, MAX_READ)
        if size == 0:
            return b""
        if self.pending_header:
            result, self.pending_header = self.pending_header[:size], self.pending_header[size:]
            return result
        if self.data_left:
            value = self.raw_read(min(size, self.data_left))
            require(value, "Truncated tar member")
            self.data_left -= len(value)
            return value
        if self.terminated:
            value = self.raw_read(size)
            self.terminator_bytes += len(value)
            require(self.terminator_bytes <= MAX_TAR_PADDING_BYTES and not any(value),
                    "Unexpected trailing tar data")
            return value
        header = self.raw_read(BLOCK)
        if not header:
            return b""
        require(len(header) == BLOCK, "Truncated tar header")
        if header == bytes(BLOCK):
            self.terminated, self.terminator_bytes = True, BLOCK
        else:
            self.validate_header(header)
        self.pending_header = header
        return self.read(size)
