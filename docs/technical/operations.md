# Self-hosted operations

[Developer guides](index.md) · [Production handover](production.md) · [System dashboard](system-operations.md)

This guide describes an optional **self-hosted staging environment**. Its installation and release process are independent of the company repository. Its paths, controller, backup timer and media volume belong to staging. The company deployment uses a separate [production runtime](production-runtime.md). Staging releases preserve CMS records, staff, submissions, integration history and media while applying reviewed migrations.

```mermaid
flowchart TD
    Candidate[Verified staging images] --> Lock[Acquire release and backup locks]
    Lock --> Pair[Back up PostgreSQL and local media]
    Pair --> Migrate[Pause writers and migrate]
    Migrate --> Ready{Services healthy?}
    Ready -->|Yes| Record[Record successful release]
    Record --> Warm[Check public warm-up separately]
    Ready -->|No| Roll[Restore previous image selection]
    Roll --> Check[Check schema compatibility and data recovery]
```

## Runtime topology

The [self-hosted Compose definition](../../infrastructure/self-hosted/compose.yml) contains public, Admin, API, worker, PostgreSQL, Redis, isolated mail capture, and a tools-profile bootstrap service. Public/Admin/API host listeners bind to loopback for the HTTPS gateway. PostgreSQL and Redis have no public port mappings; their internal network is private. Mail capture is internal and does not establish external mail delivery.

Application containers run as nonroot with read-only root filesystems, dropped capabilities, no-new-privileges, bounded resources/logs, and dedicated temporary filesystems. Persistent volumes store PostgreSQL, Redis, and local media. The API alone writes the media volume during normal operation; the bootstrap tools profile can access it for controlled operations. Never include those volumes in an image build context.

| Host location                               | Responsibility                                                        |
| ------------------------------------------- | --------------------------------------------------------------------- |
| `/etc/taskedin-staging/compose.env`         | Root-private Compose substitutions and private environment-file paths |
| `/etc/taskedin-staging/runtime`             | Independently installed reviewed runtime Compose and support files    |
| `/etc/taskedin-staging/images.override.yml` | Root-private selected immutable image IDs                             |
| `/opt/taskedin/staging/releases`            | Immutable application release records/source                          |
| `/opt/taskedin/staging/current`             | Root-owned active release selection                                   |
| `/opt/taskedin/staging/operations`          | Independently installed backup/recovery operations releases           |
| `/var/lib/taskedin-staging-cd`              | Restricted delivery spool, locks, durable activation/success state    |
| `/var/backups/taskedin-staging`             | Root-private paired database/media backups                            |

Private runtime/worker/bootstrap environment files are selected by host configuration. Do not publish their contents or render expanded Compose output into shared logs. Use validation with `--quiet` when checking interpolated configuration.

The [restricted-delivery guide](../../infrastructure/self-hosted/cd/README.md) is the detailed installation/protocol reference for the root-owned receiver, SSH/sudo templates, archive limits, locks, and activation recovery. Installing or updating that boundary is a separate administrator operation.

## Health and release verification

The independently installed gateway can also write a separate JSON performance
log with request IDs, fixed site dimensions, request and upstream timings, and
RSC/prefetch hints. It preserves existing sensitive-route logging exclusions.
See [Gateway performance logging](performance-observability.md) for fields,
private analysis, installation and retention checks. Browser paint times and
historical durations absent from older logs are outside this measurement.

The gateway gives successful content-hashed public CSS files under
`/_taskedin/styles/<family>.<16-lowercase-hex>.css` a one-year immutable policy.
This Cache-Control header is deliberately not emitted with `always`, so missing
styles and upstream errors do not inherit a year of caching. Unhashed or malformed
style names use the ordinary document policy. HTML, authenticated APIs, preview,
and sandbox policies remain independent.

The gateway also recognizes [named artwork URLs](media.md#filename-changes-and-existing-links) under `/uploads/public-design/<checksum>/`. Confirm that the original and named artwork have the same cache policy and that `/uploads/media/<uuid>/<name>` remains revalidated. The API can serve these aliases behind the existing generic uploads location before the independent gateway refresh.

Gateway configuration is installed independently of application images. A commit
changing the generator does not update the running gateway. Through the reviewed
host operations path, retain the previous configuration, review the newly generated
diff, run `nginx -t`, reload only after it passes, and verify CSS 200/304 cache headers
and a hashed-style 404 over HTTPS. If verification fails, restore the retained
configuration, test it, and reload. Do not alter CMS data or the image deployment
protocol for this gateway change.

`GET /api/v1/health` is liveness only. `GET /api/v1/health/ready` probes PostgreSQL and configured Redis with bounded timeouts and returns 503 when dependencies are unavailable. Neither endpoint validates all content, storage bytes, mail delivery, or Odoo connectivity.

Container health checks cover API readiness, public static delivery, Admin login delivery, worker dependency reachability, and supporting services. The release controller waits for application health before recording success. Follow this with a bounded online check of public and Admin routes, both locales, selected media, login/session behavior, API readiness, redirect/404 status, and private-port exposure. A static asset health response alone does not prove the CMS page path is working.

`corepack pnpm self-hosted:verify:delivery` provides the repository's delivery checks for its configured target. Use the actual release manifest/image revision when comparing source to runtime; a mutable image tag or branch name is insufficient evidence.

## Public data warm-up

Check public warming independently of release readiness:
the controller reads the no-store manifest from loopback API port 4100 and public
paths on port 3100. Both external gateway hosts deny the manifest. Limits are
twelve paths, two concurrent reads, fifteen seconds per request, ninety seconds
per batch, 64 KiB manifest and 2 MiB per document. Redirects remain canonical and
same-origin. No cookies, authorization, scripts, analytics, mutations, link crawling,
or retained document bodies are involved.

Inspect `/var/lib/taskedin-staging-cd/warmup.json`: its commit must match the
successful release, with a separate `warmed` or `degraded` outcome. Missing or
stale evidence does not prove warming. Already-deployed candidates do not rerun
activation warm-up. Warming follows durable activation and release of writer and
backup guards; first traffic may arrive before it ends. Failure does not roll back
healthy images. Install all reviewed controller modules, including `warmup.py`, and
gateway rules through separate host operations; image delivery cannot update them.

## Paired backups

The installed `taskedin-staging-backup.service` runs the reviewed backup implementation. The timer is configured for daily UTC 03:00 with a randomized delay of up to 30 minutes and persistence after missed runs. The script retains the newest seven complete tool-owned pairs. Check actual timer installation/state on the host before relying on that schedule.

An authorized host operator can invoke and inspect the unit without printing secrets:

```sh
sudo systemctl start taskedin-staging-backup.service
sudo systemctl status taskedin-staging-backup.service --no-pager
sudo systemctl list-timers taskedin-staging-backup.timer
```

Only the host administrator can perform these operations. The restricted delivery account has no general shell or systemctl permission.

The backup acquires a serialization lock, records previously running API/worker writers durably, pauses those writers, creates a PostgreSQL custom-format dump, and archives the matching media volume read-only. It validates dump readability, media member paths/types, safe nonsecret release metadata, and SHA-256 checksums before restarting writers and marking the pair complete.

A complete pair contains:

- `database.dump` and `media.tar`.
- `release-manifest.json` and `runtime-images.tsv` for source/image identity.
- `metadata.json` and `checksums.sha256` for sizes/integrity.
- `COMPLETE`, written only after pair validation and writer recovery.

A `FAILED` marker means the pair is incomplete and unsuitable for normal restore. Failed/unrecognized directories are retained for private operator review; the retention routine does not treat arbitrary ignored data as disposable. Keep backups confidential and maintain an independently verified off-host recovery copy under the environment's retention policy. Local seven-pair retention alone is not off-host disaster recovery.

The separate writer-recovery service/timer uses the durable pending-writer state. It restarts only the recorded API/worker services, waits for health, and removes that state only after success. Do not delete a pending marker simply to bypass a deployment/backup refusal.

## Restore procedure

Full data restoration is a deliberate operator recovery action, separate from automatic code rollback. The repository does not expose an unrestricted remote restore endpoint. A restore can discard CMS edits/submissions made after the selected backup; agree the recovery point and preserve the current state first.

1. Stop new authoring/submissions through the controlled maintenance boundary, pause API/worker writers, and serialize against deployments/backups. Record the active source/image and migration identities.
2. Select a complete database/media pair. Verify its `COMPLETE` marker, exact expected members, checksums, PostgreSQL dump readability, and media archive paths/types. Keep the original pair unchanged.
3. Restore the custom dump into a separate isolated PostgreSQL database and extract media into a separate controlled volume/directory, without following archive symlinks or overwriting the live volume. Validate ownership and permissions for the runtime UID.
4. Compare applied migrations with the intended application images. Check staff/Role access, Page/Template/Block relations and versions, both locales, collections, submission counts, and Media IDs/bytes. Validate private service connectivity without enabling real external Odoo or mail delivery accidentally.
5. Use reviewed private host configuration to switch the application to the validated restored database/media pair and a schema-compatible image set. Preserve the previous live pair for rollback; never combine one backup's database with another backup's media.
6. Start services, wait for readiness, verify public/Admin routes and media, then resume writes. Record the chosen recovery point and any post-backup data loss privately. Refresh or reconcile queue/security state deliberately; do not replay external integration jobs blindly.

If restoration must overwrite an existing destination, treat that as an explicit destructive recovery decision with a verified current-state backup. Never improvise a database reset, seed, or volume deletion during a failed release.

## Failed activation and recovery

The deployment controller journals previous release/image selection before changing application services. On failed migration/startup/readiness it restores the previous image selection and application release, then checks health. It never automatically restores the database or media. Schema changes already applied may require an operator decision or forward repair.

The root-installed activation recovery wrapper and its systemd unit recover an interrupted journal under deployment/backup locks. Backup writer recovery is a separate mechanism. Review both states when an interrupted backup precedes deployment. A pending durable rollback must remain intact until recovery is confirmed.

## Odoo recovery

Keep external delivery disabled in staging and production. A health probe confirms service availability only. The [Odoo log](admin-dashboard.md#odoo-in-forms) and the attempt audit record individual outcomes.

1. Open `/forms/odoo` and check the mode and route. Historical and excluded requests stay in the CMS even if pending. A `SIM-` receipt is local. A live record belongs to its original connection binding.
2. Check the [runtime settings](configuration.md#odoo) on both processes, including the database, Redis prefix and selected queue. The worker scans every five seconds. Respect a later scheduled retry time.
3. For a known failure, correct the cause and use the eligible retry action. Refresh on a version conflict. For an uncertain result, use Verify with the original connection to read the existing lead. Check its external ID, the Taskedin reference and the verification timestamp. A mismatch, missing marker, timeout or incomplete search needs provider review. Keep the original record and avoid submitting it again. An expired lease or lost response blocks replay.
4. To pause simulation, turn off the saved switch. To pause external requests, use the activation control. Already claimed work may finish. For a full stop, disable both runtime flags on both processes and restart them. Preserve requests, bindings, profile versions and logs.
5. A stuck renewal or `RENEW` result may indicate a consumed refresh token. Pause delivery and verify the service account with the provider. Replace or clear the affected credentials through the authorized settings workflow. Run a new check before any approved reactivation. Never clear the rotation flag or rewrite a binding manually.

## Provider recovery

Keep restored databases isolated from external SMTP and Odoo services. Confirm that the matching encryption key is available from private recovery storage. Verify approved destinations, reset any compromised credentials, check pending jobs and review the independent delivery switches. A missing key or removed host can block a saved provider. [Restoring server mail settings](system-security-mail.md#configure-a-provider) clears the SMTP override and can resume a configured server transport. Verify the target first.

## Troubleshooting

For optional direct invalidation, install the external gateway denial for
`/api/internal/public-revalidate` on both hosts before enabling it. The callback
accepts a strict event body up to 16 KiB, HMAC-SHA256 over timestamp-dot-raw-body,
and a timestamp within sixty seconds. It accepts no caller-chosen tags or URLs.
`PUBLIC_INVALIDATION_DELIVERY_FAILED` identifies best-effort delivery failure by
event ID/scope only. Verify saved CMS state, configuration, and internal connectivity;
TTL remains sixty seconds. `PUBLIC_WARMUP_RESULT` reports subsequent warming
separately. Warming failure does not undo committed CMS content. Keep all secrets
and runtime logs private; there is no Outbox retry service.

| Symptom                                    | Inspect first                                                                                            | Corrective direction                                                                             |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| API will not start                         | Bounded environment validation error, required Redis/Admin origin, private file selection                | Correct the selected private configuration; keep deployed protection enabled                     |
| Liveness works, readiness fails            | Database/Redis health, network names, connection credentials, migrations                                 | Restore dependency reachability before routing traffic                                           |
| Public page shows stale settings           | API process cache and Next.js 60-second revalidation                                                     | Verify saved data, then allow cache expiry or perform controlled service refresh                 |
| Media row exists but image is missing      | Storage key, actual bytes, selected volume/bucket, public prefix/proxy                                   | Restore the matched bytes or fix configuration; do not invent a URL                              |
| Admin login/logout fails                   | Cookie Secure/path/origin, gateway headers, Redis protection state, account status                       | Correct same-origin/TLS configuration and inspect safe auth responses                            |
| Request saved, Odoo remains pending/failed | Mode, provider binding, selected routes, worker and retry time                                           | Follow [Odoo recovery](#odoo-recovery)                                                           |
| Content-sync refuses apply                 | Migration/target fingerprint, natural keys, plan/package hashes, media collision                         | Produce a new reviewed plan or reconcile the actual conflict                                     |
| Release refused before activation          | Artifact size/hash, pinned host key, manifest/source/image identity, monotonic run number, disk capacity | Rebuild/retry the intended immutable candidate; do not weaken receiver validation                |
| Writers remain stopped                     | Backup pending state and recovery unit health                                                            | Run the reviewed writer recovery under its lock; retain incomplete pair evidence                 |
| Previous images fail after migration       | Schema compatibility and durable activation journal                                                      | Preserve data, diagnose migration compatibility, and choose reviewed forward repair/data restore |

Keep raw logs, dumps, environment output, cookies, reset tokens, and submission exports private. Prefer bounded diagnostic facts over copying full process environments into an issue.
