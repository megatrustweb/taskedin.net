"""Regressions for allocations and filesystem work hidden inside tar metadata."""
import gzip
from pathlib import Path
import sys
import tarfile
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from archives import extract_source, unpack_outer
from contract import SOURCE_EXPANDED_LIMIT, Rejected
from host import Host
from image_archive import validate_images
from tar_guard import TarGuardReader
from test_boundary import COMMIT, fixture, tar_bytes


class ProbeReader:
    """Refuse an unsafe request before the standard library can allocate it."""
    def __init__(self, source, observed):
        self.source, self.observed = source, observed

    def read(self, size=-1):
        self.observed.append(size)
        if size < 0 or size > 65536:
            raise Rejected("Test intercepted an unbounded parser read")
        return self.source.read(size)

    def __getattr__(self, name):
        return getattr(self.source, name)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.source.close()


class TarLimitsTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)

    def tearDown(self):
        self.temporary.cleanup()

    def assert_rejected_before_extension_read(self, raw, boundary):
        path = self.root / "probe.tar"
        path.write_bytes(raw if boundary == "outer" else gzip.compress(raw))
        observed = []
        original_path_open, original_tar_open = Path.open, tarfile.bltn_open
        original_stream_read, original_gzip_open = tarfile._Stream.read, gzip.open

        def path_open(candidate, *args, **kwargs):
            value = original_path_open(candidate, *args, **kwargs)
            return ProbeReader(value, observed) if candidate == path else value

        def tar_open(candidate, *args, **kwargs):
            value = original_tar_open(candidate, *args, **kwargs)
            return ProbeReader(value, observed) if Path(candidate) == path else value

        def gzip_open(*args, **kwargs):
            return ProbeReader(original_gzip_open(*args, **kwargs), observed)

        def stream_read(stream, size):
            observed.append(size)
            if size < 0 or size > 65536:
                raise Rejected("Test intercepted an unbounded extension read")
            return original_stream_read(stream, size)

        with patch.object(Path, "open", path_open), patch.object(tarfile, "bltn_open", tar_open), \
                patch.object(gzip, "open", gzip_open), patch.object(tarfile._Stream, "read", stream_read):
            with self.assertRaises(Rejected):
                if boundary == "outer":
                    unpack_outer(path, self.root, COMMIT)
                elif boundary == "source":
                    extract_source(path, self.root / "source")
                else:
                    validate_images(path, fixture()[0])
        self.assertTrue(observed)
        self.assertGreaterEqual(min(observed), 0)
        self.assertLessEqual(max(observed), 512)
        self.assertFalse((self.root / "source").exists())

    def test_giant_declared_extensions_are_rejected_from_header_without_payload_read(self):
        for kind in (tarfile.GNUTYPE_LONGNAME, tarfile.GNUTYPE_LONGLINK,
                     tarfile.XHDTYPE, tarfile.XGLTYPE, tarfile.GNUTYPE_SPARSE):
            header = tarfile.TarInfo("unsupported-extension")
            header.type, header.size = kind, 2**34
            raw = header.tobuf(format=tarfile.GNU_FORMAT)
            for boundary in ("outer", "source", "images"):
                with self.subTest(kind=kind, boundary=boundary):
                    self.assert_rejected_before_extension_read(raw, boundary)

    def test_gzip_extension_bomb_is_rejected_before_metadata_is_inflated(self):
        for kind in (tarfile.GNUTYPE_LONGNAME, tarfile.XHDTYPE):
            header = tarfile.TarInfo("unsupported-extension")
            header.type, header.size = kind, 2 * 1024**2
            raw = header.tobuf(format=tarfile.GNU_FORMAT) + bytes(header.size)
            for boundary in ("source", "images"):
                with self.subTest(kind=kind, boundary=boundary):
                    self.assert_rejected_before_extension_read(raw, boundary)

    def test_implicit_parent_directories_count_toward_source_member_limit(self):
        path = self.root / "source.tar.gz"
        names = {f"root{index}/" + "/".join(f"d{depth}" for depth in range(20)) + "/file": b""
                 for index in range(3)}
        path.write_bytes(tar_bytes(names, True))
        destination = self.root / "source"
        with self.assertRaises(Rejected):
            extract_source(path, destination, byte_limit=1, member_limit=3)
        self.assertFalse(destination.exists())

    def test_source_depth_is_bounded_before_creating_destination(self):
        path = self.root / "source.tar.gz"
        path.write_bytes(tar_bytes({"/".join(["d"] * 33) + "/file": b""}, True))
        destination = self.root / "source"
        with self.assertRaises(Rejected):
            extract_source(path, destination)
        self.assertFalse(destination.exists())

    def test_normal_payload_reads_remain_bounded_for_giant_caller_request(self):
        import io
        member = tarfile.TarInfo("ordinary-file")
        member.size = 100000
        observed = []
        reader = TarGuardReader(ProbeReader(io.BytesIO(member.tobuf() + bytes(member.size)), observed),
                                byte_limit=100000, member_limit=1)
        self.assertEqual(len(reader.read(2**34)), 512)
        self.assertEqual(len(reader.read(2**34)), 65536)
        self.assertLessEqual(max(observed), 65536)
        with self.assertRaises(Rejected):
            reader.read(-1)

    def test_ustar_prefix_path_is_supported_without_extension_records(self):
        import io
        output = io.BytesIO()
        name = "packages/database/prisma/seed/assets/public-design/files/" + "a" * 64 + ".webp"
        with tarfile.open(fileobj=output, mode="w:", format=tarfile.USTAR_FORMAT) as archive:
            member = tarfile.TarInfo(name)
            member.size = 1
            archive.addfile(member, io.BytesIO(b"x"))
        path = self.root / "source.tar.gz"
        path.write_bytes(gzip.compress(output.getvalue()))
        destination = self.root / "source"
        extract_source(path, destination)
        self.assertEqual((destination / name).read_bytes(), b"x")

    def test_record_boundary_accepts_two_zero_blocks_and_remaining_record_padding(self):
        payload = bytes(18 * tarfile.BLOCKSIZE)
        raw = gzip.decompress(tar_bytes({"payload.bin": payload}, True))
        member_end = tarfile.BLOCKSIZE + len(payload)
        self.assertEqual(len(raw) - member_end, tarfile.RECORDSIZE + tarfile.BLOCKSIZE)
        self.assertFalse(any(raw[member_end:]))
        path = self.root / "aligned-source.tar.gz"
        path.write_bytes(gzip.compress(raw))
        destination = self.root / "source"
        extract_source(path, destination)
        self.assertEqual((destination / "payload.bin").read_bytes(), payload)

    def test_record_boundary_still_rejects_an_extra_zero_block_or_nonzero_tail(self):
        raw = gzip.decompress(tar_bytes({"payload.bin": bytes(18 * tarfile.BLOCKSIZE)}, True))
        for index, extra in enumerate((bytes(tarfile.BLOCKSIZE), b"x" + bytes(tarfile.BLOCKSIZE - 1))):
            with self.subTest(extra=extra[:1]):
                path = self.root / f"extra-padding-{index}.tar.gz"
                path.write_bytes(gzip.compress(raw + extra))
                destination = self.root / f"source-{index}"
                with self.assertRaises(Rejected):
                    extract_source(path, destination)
                self.assertFalse(destination.exists())

    @unittest.skipUnless(sys.platform == "linux", "POSIX inode metadata")
    def test_source_preflight_reserves_metadata_blocks_and_inodes(self):
        host = Host()
        for free, inodes in ((SOURCE_EXPANDED_LIMIT + 1024**3, 1000000), (100 * 1024**3, 5)):
            with self.subTest(free=free, inodes=inodes), \
                    patch("host.shutil.disk_usage", return_value=SimpleNamespace(free=free)), \
                    patch("host.os.statvfs", return_value=SimpleNamespace(f_favail=inodes)):
                with self.assertRaises(Rejected):
                    host.check_space()


if __name__ == "__main__":
    unittest.main()
