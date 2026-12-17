"""Fixed host command adapter. Uploaded data cannot select programs or Compose files."""
from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time

from contract import APPS, SOURCE_ENTRY_DISK_BYTES, SOURCE_ENTRY_LIMIT, SOURCE_EXPANDED_LIMIT, Rejected, require
from storage import secure_path, atomic_json
from image_identity import ValidatedImages, bind_loaded_image
from warmup import warm_public_routes


@dataclass(frozen=True)
class Paths:
    state: Path = Path("/var/lib/taskedin-staging-cd")
    releases: Path = Path("/opt/taskedin/staging/releases")
    current: Path = Path("/opt/taskedin/staging/current")
    config: Path = Path("/etc/taskedin-staging")
    backup: Path = Path("/var/backups/taskedin-staging")
    operations: Path = Path("/opt/taskedin/staging/operations/current/infrastructure/self-hosted")

    @property
    def runtime(self): return self.config / "runtime"
    @property
    def override(self): return self.config / "images.override.yml"
    @property
    def success(self): return self.state / "successful.json"
    @property
    def journal(self): return self.state / "activation.json"
    @property
    def pending(self): return self.backup / ".writers.pending"
    @property
    def deploy_lock(self): return self.state / ".deploy.lock"
    @property
    def backup_lock(self): return self.backup / ".lock"


def run(arguments, timeout=120, capture=False):
    try:
        completed = subprocess.run(arguments, stdin=subprocess.DEVNULL,
                                   stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, timeout=timeout, check=True, cwd="/",
                                   env={"PATH": "/usr/sbin:/usr/bin:/sbin:/bin", "LC_ALL": "C", "HOME": "/root"})
        if capture:
            require(len(completed.stdout) <= 1024**2, "Host response too large")
            return completed.stdout.decode("utf-8")
        return ""
    except (subprocess.SubprocessError, UnicodeError, OSError) as error:
        raise Rejected("Host command failed or timed out") from error


class Host:
    def __init__(self, paths=None, command=run, warmer=warm_public_routes):
        self.paths, self.run = paths or Paths(), command
        self.warmer = warmer

    def warm_public(self, commit):
        try:
            result = self.warmer(commit)
            require(len(json.dumps(result).encode()) <= 65536, "Warmup state exceeds limit")
            atomic_json(self.paths.state / "warmup.json", result)
            return result
        except Exception:
            return {"version": 1, "commit": commit, "status": "degraded",
                    "succeeded": 0, "failed": [], "errorCode": "WARMUP_STATE_UNAVAILABLE"}

    def preflight(self):
        require(os.geteuid() == 0, "Root controller required")
        for path in (self.paths.state, self.paths.state / "spool", self.paths.backup):
            secure_path(path, private=True, directory=True)
        for path in (self.paths.releases, self.paths.config, self.paths.runtime):
            secure_path(path, directory=True)
        for name in ("compose.yml", "postgres-init.sql", "redis-entrypoint.sh"):
            secure_path(self.paths.runtime / name)
        secure_path(self.paths.config / "compose.env", private=True)
        secure_path(self.paths.override, private=True)
        secure_path(self.current_release(), directory=True)
        operations = self.paths.operations.resolve(strict=True)
        expected = self.paths.current.parent / "operations/releases"
        require(operations.parent.parent.parent == expected and
                operations.parts[-2:] == ("infrastructure", "self-hosted"), "Invalid operations selection")
        secure_path(operations / "backup-staging.sh")
        secure_path(operations / "recover-staging-writers.sh")
        for path in (self.paths.success, self.paths.journal, self.paths.deploy_lock, self.paths.backup_lock):
            if path.exists() or path.is_symlink():
                secure_path(path, private=True)

    def check_space(self, upload_size=0, expanded_images=0):
        reserve = 1024**3
        require(shutil.disk_usage(self.paths.state).free >= upload_size * 2 + 512 * 1024**2 + reserve,
                "Insufficient artifact spool space")
        source_space = SOURCE_EXPANDED_LIMIT + SOURCE_ENTRY_LIMIT * SOURCE_ENTRY_DISK_BYTES
        require(shutil.disk_usage(self.paths.releases).free >= source_space + reserve,
                "Insufficient immutable source space")
        require(os.statvfs(self.paths.releases).f_favail >= SOURCE_ENTRY_LIMIT + 1024,
                "Insufficient immutable source inode headroom")
        if expanded_images:
            root = self.run(["/usr/bin/docker", "info", "--format", "{{.DockerRootDir}}"], capture=True).strip()
            require(re.fullmatch(r"/[-A-Za-z0-9_./]+", root) and ".." not in root.split("/"),
                    "Invalid Docker storage location")
            secure_path(Path(root), directory=True)
            require(shutil.disk_usage(root).free >= expanded_images * 2 + reserve,
                    "Insufficient Docker image storage space")

    def current_release(self):
        current = self.paths.current
        require(current.is_symlink() and current.lstat().st_uid == os.geteuid(), "Unsafe active release selection")
        target = current.resolve(strict=True)
        require(target.parent == self.paths.releases.resolve(strict=True), "Active release escapes release directory")
        return target

    def compose(self, *arguments, timeout=120, capture=False):
        return self.run(["/usr/bin/docker", "compose", "--project-name", "taskedin-staging",
                         "--env-file", str(self.paths.config / "compose.env"),
                         "-f", str(self.paths.runtime / "compose.yml"), "-f", str(self.paths.override),
                         *arguments], timeout=timeout, capture=capture)

    def loaded_images(self, manifest, validated_images):
        require(isinstance(validated_images, ValidatedImages) and validated_images.matches(manifest),
                "Verified image identity proof required")
        native_ids = {}
        projection = ('{"Id":{{json .Id}},"RepoTags":{{json .RepoTags}},"Os":{{json .Os}},'
                      '"Architecture":{{json .Architecture}},"RootFS":{{json .RootFS}},'
                      '"Revision":{{json (index .Config.Labels "org.opencontainers.image.revision")}}}')
        for service, image in manifest["images"].items():
            result = self.run(["/usr/bin/docker", "image", "inspect", "--format", projection, image["tag"]], capture=True)
            try:
                native_ids[service] = bind_loaded_image(json.loads(result), validated_images.identities[service],
                                                        image["tag"], manifest["commit"])
            except (ValueError, TypeError, KeyError) as error:
                raise Rejected("Invalid loaded image identity") from error
        return native_ids

    def backup(self):
        self.run([str(self.paths.operations / "recover-staging-writers.sh")], timeout=330)
        self.run([str(self.paths.operations / "backup-staging.sh")], timeout=960)

    def stop_migration(self, commit):
        name = "taskedin-staging-migrate-" + commit
        identity = self.run(["/usr/bin/docker", "container", "ls", "-a", "--filter", f"name=^/{name}$",
                             "--format", "{{.ID}}"], capture=True).strip()
        if identity:
            require(re.fullmatch(r"[0-9a-f]{12,64}", identity), "Invalid migration container identity")
            self.run(["/usr/bin/docker", "container", "rm", "-f", identity], timeout=90)

    def migrate(self, commit):
        try:
            self.compose("run", "--rm", "--no-deps", "--pull", "never", "--name",
                         "taskedin-staging-migrate-" + commit, "bootstrap", "corepack", "pnpm",
                         "prisma:migrate:deploy", timeout=600)
        finally:
            self.stop_migration(commit)

    def start_apps(self):
        self.compose("up", "-d", "--no-deps", "--no-build", "--pull", "never", *APPS, timeout=240)

    def healthy(self, deadline_seconds=180):
        deadline = time.monotonic() + deadline_seconds
        while True:
            ready = True
            for service in APPS:
                identity = self.compose("ps", "-a", "-q", service, capture=True).strip()
                require(re.fullmatch(r"[0-9a-f]{12,64}", identity), "Missing application container")
                health = self.run(["/usr/bin/docker", "container", "inspect", "--format",
                                   "{{.State.Health.Status}}", identity], timeout=15, capture=True).strip()
                require(health in ("healthy", "starting"), "Application readiness failed")
                ready = ready and health == "healthy"
            if ready:
                return
            require(time.monotonic() < deadline, "Application readiness timed out")
            time.sleep(2)
