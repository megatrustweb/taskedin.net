"""Root ownership checks, durable replacements, and bounded advisory locking."""
import json
import os
from pathlib import Path
import stat
import time

from contract import Rejected, require


def secure_path(path, private=False, directory=False):
    path = Path(path)
    require(path.is_absolute(), "Host path must be absolute")
    for item in reversed((path, *path.parents)):
        info = item.lstat()
        require(not stat.S_ISLNK(info.st_mode) and info.st_uid == 0 and not info.st_mode & 0o022,
                "Unsafe host path ownership or permissions")
        require(stat.S_ISDIR(info.st_mode) or (item == path and stat.S_ISREG(info.st_mode) and info.st_nlink == 1),
                "Unsafe host path type")
    info = path.stat()
    require(not directory or path.is_dir(), "Host directory required")
    if private:
        require(stat.S_IMODE(info.st_mode) in ((0o700,) if path.is_dir() else (0o400, 0o600)),
                "Private host path required")
    return path


def sync_directory(path):
    if os.name == "posix":
        descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)


def atomic_write(path, data):
    temporary = path.with_name(path.name + ".next")
    if temporary.exists() or temporary.is_symlink():
        info = temporary.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid() and
                info.st_nlink == 1 and stat.S_IMODE(info.st_mode) == 0o600, "Unsafe interrupted state file")
        temporary.unlink()
    descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(descriptor, "wb") as output:
            output.write(data)
            output.flush()
            os.fsync(output.fileno())
        os.replace(temporary, path)
        sync_directory(path.parent)
    finally:
        temporary.unlink(missing_ok=True)


def atomic_json(path, value):
    atomic_write(path, (json.dumps(value, sort_keys=True) + "\n").encode())


def select_release(current, release):
    temporary = current.with_name(".current.next")
    # Only a tool-owned stale symlink may remain after a killed replacement.
    if temporary.is_symlink():
        require(temporary.lstat().st_uid == os.geteuid(), "Unsafe temporary selection")
        temporary.unlink()
    temporary.symlink_to(release, target_is_directory=True)
    os.replace(temporary, current)
    sync_directory(current.parent)


class FileLock:
    def __init__(self, path, timeout=30):
        self.path, self.timeout, self.descriptor = path, timeout, None

    def __enter__(self):
        import fcntl
        flags = os.O_RDWR | os.O_CREAT | getattr(os, "O_NOFOLLOW", 0)
        self.descriptor = os.open(self.path, flags, 0o600)
        info = os.fstat(self.descriptor)
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and
                info.st_uid == os.geteuid() and stat.S_IMODE(info.st_mode) == 0o600,
                "Unsafe operation lock")
        deadline = time.monotonic() + self.timeout
        while True:
            try:
                fcntl.flock(self.descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return self
            except BlockingIOError:
                if time.monotonic() >= deadline:
                    os.close(self.descriptor)
                    self.descriptor = None
                    raise Rejected("Another staging operation holds the lock")
                time.sleep(min(0.1, max(0, deadline - time.monotonic())))

    def __exit__(self, *_):
        import fcntl
        if self.descriptor is not None:
            fcntl.flock(self.descriptor, fcntl.LOCK_UN)
            os.close(self.descriptor)
            self.descriptor = None
