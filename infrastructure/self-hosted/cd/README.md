# Restricted staging delivery

This optional controller runs on a separately managed staging host. Installing it requires an independent host configuration. Host
installation is a separate administrator operation. The deployment account cannot
install or update the controller, Compose definitions, credentials, gateway, data
services, volumes, or backup/recovery programs.

After durable healthy activation, `warmup.py` performs bounded read-only public
data warming on fixed loopback ports. The atomic `warmup.json` outcome is separate
from release success; degraded warming never triggers rollback. Install all
reviewed controller modules together through host operations, not image delivery.

## Artifact and SSH protocol

The only accepted SSH original command is:

```text
deploy BYTE_SIZE FULL_40_LOWERCASE_COMMIT_SHA FULL_64_LOWERCASE_OUTER_SHA256
```

Standard input is one uncompressed tar, at most 4 GiB and a multiple of 512 bytes.
The sender must close stdin. Transfer and archive validation have a 900-second
deadline. The tar contains exactly `manifest.json`, `images.tar.gz`, and optionally
`source.tar.gz`; all members must be ordinary files. The source archive is created
by `infrastructure/self-hosted/release-archive.mjs` and contains traceability source.
The producer uses USTAR headers, whose bounded prefix fields support long source
paths. A raw 512-byte header gate rejects GNU long-name/long-link, PAX/global,
sparse, link and special-file records before the tar library receives them. Every
underlying tar-stream read is capped at 64 KiB. OCI image metadata remains supported as
ordinary JSON files; tar extension records are unsupported.

The JSON manifest has exactly these fields:

```json
{
  "schemaVersion": 1,
  "commit": "FULL_40_LOWERCASE_COMMIT_SHA",
  "runNumber": 1,
  "imagesArchive": { "size": 123, "sha256": "FULL_64_LOWERCASE_SHA256" },
  "sourceArchive": { "size": 123, "sha256": "FULL_64_LOWERCASE_SHA256" },
  "images": {
    "public": { "tag": "taskedin-staging/public:FULL_COMMIT", "id": "sha256:CONFIG_DIGEST" },
    "admin": { "tag": "taskedin-staging/admin:FULL_COMMIT", "id": "sha256:CONFIG_DIGEST" },
    "api": { "tag": "taskedin-staging/api:FULL_COMMIT", "id": "sha256:CONFIG_DIGEST" },
    "worker": { "tag": "taskedin-staging/worker:FULL_COMMIT", "id": "sha256:CONFIG_DIGEST" },
    "bootstrap": { "tag": "taskedin-staging/bootstrap:FULL_COMMIT", "id": "sha256:CONFIG_DIGEST" }
  }
}
```

Each tag uses the complete commit. Each distinct manifest ID is the SHA-256 of its
saved Docker image config. This portable identity is independent of the daemon's
native manifest or index ID. Every config must be Linux/amd64 with
`org.opencontainers.image.revision` equal to the commit. The packaging job uses an
ephemeral containerd image store and builds with `--load --provenance=false
--platform linux/amd64`. The existing server image store is preserved.

Use one `docker image save` for the five explicitly named tags and gzip its output
so shared layers are stored once. Discover the portable IDs from the bounded
archive before constructing the manifest, then verify the completed manifest:

```sh
python3 -I infrastructure/self-hosted/cd/describe_images.py --archive images.tar.gz --commit "$COMMIT"
python3 -I infrastructure/self-hosted/cd/verify_artifact.py manifest.json images.tar.gz "$COMMIT"
```

Discovery prints only `configIds`, keyed by the five service names, and
`expandedBytes`. Validation binds every stored descriptor and layer digest/size to
the exact image config and checks expanded layer hashes against its ordered
`rootfs.diff_ids`. OCI exports may contain a direct platform manifest or one index
containing exactly one Linux/amd64 manifest. Multi-platform and attestation indexes
are rejected. Tag annotations must match their own config's exact approved tag.

After loading, the controller accepts a native daemon ID only if it matches a
validated config, platform manifest, or single-platform index digest. It also
checks the tag, platform, revision and ordered root filesystem hashes. Compose and
local backup release metadata use those proven immutable native IDs. A classic
export without an OCI graph supports only a daemon whose native ID is the config
digest; synthesized containerd IDs are rejected.

`sourceArchive` may be `null`, in which case `source.tar.gz` must be absent. Source
is limited to 128 MiB compressed, 512 MiB expanded, and 50,000 total files and
directories including implicit parents, with at most 32 path components. The
complete extraction layout is checked before the destination is created. Source
preflight reserves 4 KiB per allowed entry plus 1 GiB headroom and checks available
inodes. Image data is
limited to 16 GiB of expanded payload including nested gzip layers, 50,000 members,
and 16 MiB of parsed JSON metadata. Zstandard layers are rejected.
Links, special files, path traversal, duplicate keys/members, and hidden trailing
payloads are rejected. Image filesystem layers are passed only to Docker and never
extracted onto the host by the controller.

`runNumber` is the positive sequence number assigned by the release operator. A successful
deployment advances the durable high-water mark. Older runs and altered artifacts
for the same run are rejected. Retrying the same successful run, commit and outer
checksum returns `already-deployed`. Failed activation does not advance the mark.
Preserve the sequence and the state file across operator changes.

## Administrator installation

Install only reviewed source. Keep controller files and all ancestor directories
root-owned without group/other write permission. Python 3.11 or newer, Docker Compose,
and the existing independent backup operations release are required. Do not install
from a received artifact or automate controller updates using the deployment key.

- Copy the `.py` files into `/usr/local/lib/taskedin-staging-cd/` with root ownership
  and mode `0644`; install both launcher files in `/usr/local/sbin/` with mode `0755`.
- Create `/var/lib/taskedin-staging-cd/` and its `spool/` child with mode `0700`.
- Create `/etc/taskedin-staging/runtime/` and copy the independently reviewed
  `compose.yml`, `postgres-init.sql`, and `redis-entrypoint.sh` into it. Preserve the
  existing project name, ports, data definitions, volumes, env-file references and
  disabled external email/Odoo delivery. Future artifacts cannot change these files.
- Keep `/etc/taskedin-staging/compose.env` and `images.override.yml` root-owned
  `0600`. Runtime secret files remain root-private. The controller checks metadata
  and does not print or parse their contents.
- Keep `/var/backups/taskedin-staging/` root-owned `0700` and its `.lock` file `0600`.
  Preserve the existing independent operations release and writer-recovery timer.
- Create `taskedin-deploy` as a password-locked account with shell `/bin/sh`, no
  supplementary privileged groups, no Docker socket access, and no writable home.
- Install `taskedin-staging-deploy.sudoers` as
  `/etc/sudoers.d/taskedin-staging-deploy`, root-owned `0440`, and validate with
  `visudo -cf /etc/sudoers.d/taskedin-staging-deploy`. Its empty argument pattern
  permits only the fixed receive launcher with no arguments; it does not grant a shell.
- Replace the public-key placeholder in the authorized-keys example with the
  dedicated delivery public key. Install it as root-owned
  `/etc/ssh/authorized_keys/taskedin-deploy`, mode `0644`. OpenSSH reads the public-key
  file using the deployment account, so it must be readable by that account while
  remaining writable only by root. Use the SSH Match configuration template, validate `sshd -t`,
  and preserve a separate administrator session before reloading SSH.
- Install the recovery service/timer under `/etc/systemd/system/`; run
  `systemctl daemon-reload` and enable the recovery timer after installation checks.
  The timer only handles this controller's activation journal. It does not enable
  the normal backup timer or alter the existing backup writer-recovery units.

Pin the server's verified host key on the sending machine. Do not use an administrative SSH key,
disable host-key checking, or allow agent/port forwarding for this account.

## Activation and recovery

The receiver checks host ownership, private paths, available spool/source/Docker
storage, archive integrity, exact image identities and revision labels. A deployment
lock serializes all receivers and activation recovery. The controller invokes the
existing writer recovery and paired backup **before** acquiring the backup `.lock`
itself; the backup retains its existing independent lock behavior. Residual
`.writers.pending` blocks activation. During migration, activation, readiness and
rollback, the held backup lock excludes both scheduled backups and writer recovery.

A distinct `taskedin-staging-cd-activation-v1` record occupies `.writers.pending`
while an activation journal is active. Existing backups refuse every pending record;
existing writer recovery refuses this unrecognized header. This durable guard keeps
both fail-closed after `SIGKILL` releases locks, until CD recovery finishes. Existing
backup writer records are never overwritten. Only an exact root-private guard for
the journaled commit is removed after a healthy activation or rollback.

Before stopping API/worker writers, the controller fsyncs a recovery journal with
the previous image override and code selection. It loads validated images, stops
only API/worker, applies the fixed bootstrap command
`corepack pnpm prisma:migrate:deploy`, and starts only public/admin/API/worker with
`--no-deps --no-build --pull never`. It never seeds, imports content, resets a
database, recreates data services, or removes volumes. Health checks include API
readiness. A failed migration or readiness check restores the previous override and
release, then restarts/checks the previous application images.

The root-reviewed Compose and relative bind assets are copied to each release's
`infrastructure/self-hosted/` paths for compatibility with existing backup/recovery.
Uploaded source stays under `release/source/` and is never a root operation input.

After interruption, the next receive call or root-only recovery timer stops any
remaining migration container and restores the recorded application selection. A
failed recovery retains `activation.json`; its presence requires investigation if
automatic retries cannot succeed. The controller never restores the database.
Migrations must therefore remain compatible with the prior application images;
irreversible/schema-breaking migrations require a separately reviewed operator plan.
Release sources and old Docker images are retained for rollback; cleanup is a
separate administrator operation. A private backup failure also requires the
existing backup/writer recovery procedure before deployment can continue.

## Verification

Run the Linux suite with:

```sh
python3 -B -m unittest discover -s infrastructure/self-hosted/cd/tests -v
```

The tests use real tar/gzip streams, files and POSIX locks. Host commands are fake,
so the suite does not migrate a database, load images, send mail, or change services.
Live installation still requires an authorized denied-command check, controlled
failed activation, paired backup evidence and online readiness verification.
