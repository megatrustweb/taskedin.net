"""Installed entry point. All configuration paths are compiled into the reviewed code."""
import os
from pathlib import Path
import signal
import sys
import tempfile

# -I excludes CWD, PYTHONPATH, and user-site hooks; this root-owned directory is explicit.
sys.path.insert(0, str(Path(__file__).resolve().parent))

from activation import activate, restore_locked, recover
from archives import receive, unpack_outer
from contract import Rejected, parse_command, require
from host import Host
from image_archive import validate_images
from storage import FileLock


def interrupted(*_):
    raise Rejected("Staging operation interrupted or timed out")


def dispatch():
    require(len(sys.argv) == 2 and sys.argv[1] in ("receive", "recover"), "Denied controller arguments")
    if sys.argv[1] == "receive":
        size, commit, checksum = parse_command(os.environ.get("SSH_ORIGINAL_COMMAND", ""))
    os.environ.clear()
    os.environ.update(PATH="/usr/sbin:/usr/bin:/sbin:/bin", LC_ALL="C", HOME="/root")
    os.umask(0o077)
    host = Host()
    host.preflight()
    for name in ("SIGTERM", "SIGINT", "SIGHUP", "SIGALRM"):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), interrupted)
    if sys.argv[1] == "recover":
        print("recovered" if recover(host) else "no-pending-activation")
        return
    with FileLock(host.paths.deploy_lock, timeout=30):
        if host.paths.journal.exists():
            with FileLock(host.paths.backup_lock, timeout=30):
                restore_locked(host)
        host.check_space(upload_size=size)
        with tempfile.TemporaryDirectory(prefix="receive-", dir=host.paths.state / "spool") as directory:
            spool = Path(directory)
            upload = spool / "upload.tar"
            signal.alarm(900)
            receive(sys.stdin.buffer, upload, size, checksum)
            manifest = unpack_outer(upload, spool, commit)
            expanded = validate_images(spool / "images.tar.gz", manifest)
            signal.alarm(0)
            host.check_space(expanded_images=expanded)
            print(activate(host, manifest, spool, checksum, validated_images=expanded))


if __name__ == "__main__":
    try:
        dispatch()
    except Rejected as error:
        print("Taskedin staging: " + str(error))
        sys.exit(1)
    except BaseException:
        # Never print subprocess output, environment, payloads, traces, or credentials.
        print("Taskedin staging operation failed; inspect private host state.")
        sys.exit(1)
