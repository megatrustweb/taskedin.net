"""Fail-closed interoperability with the independently installed backup/recovery v1."""
import os
import stat

from contract import require
from storage import atomic_write, sync_directory


def guard_bytes(commit):
    return ("taskedin-staging-cd-activation-v1\n" + commit + "\n").encode()


def owns_guard(path, commit):
    if not path.exists() and not path.is_symlink():
        return False
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_uid == os.geteuid() and
            stat.S_IMODE(info.st_mode) == 0o600 and info.st_size == len(guard_bytes(commit)),
            "Pending backup writer state blocks activation recovery")
    require(path.read_bytes() == guard_bytes(commit), "Pending backup writer state blocks activation recovery")
    return True


def write_guard(path, commit):
    require(not path.exists() and not path.is_symlink(), "Pending backup writers block activation")
    # Existing backup rejects every pending record; writer recovery rejects this version.
    atomic_write(path, guard_bytes(commit))


def clear_guard(path, commit):
    if owns_guard(path, commit):
        path.unlink()
        sync_directory(path.parent)
