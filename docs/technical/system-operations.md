# System operations

The dashboard opens at `/system/overview`. Use the same-origin `/api/v1/system` API with staff authentication. All routes below require `system.read`. See [staff access](administration.md), [security and email](system-security-mail.md) and [General settings](general-settings.md) for related controls.

## Triage an alert

```mermaid
flowchart TD
    Check[Review service overview] --> Failed{Dependency unhealthy?}
    Failed -->|Yes| Runtime[Check service health and private connectivity]
    Failed -->|No| Trace[Correlate request ID and time]
    Trace --> Action{Which operation failed?}
    Action -->|Request| Logs[Inspect API and gateway logs]
    Action -->|Media| Inventory[Compare object presence and delivery URL]
    Action -->|Job| Jobs[Inspect attempts and eligibility]
    Action -->|Backup| Receipt[Check receipt and operator history]
```

Operational events help localize a fault. For a change to staff, permissions or content, review the [Audit Trail](administration.md#audit-trail) separately.

## Service status and logs

- `GET /overview` samples the public favicon, dashboard login, API, PostgreSQL, security Redis, storage adapter and BullMQ worker. The two HTTP probes only use internal service names or loopback. The worker probe checks the queue for the selected Odoo runtime. Queue reachability does not establish active delivery or provider acceptance. Mail status uses the active [SMTP provider and delivery switch](system-security-mail.md#mail-delivery). Use an account-only test to check delivery. Backup status and recent error counts require the corresponding read permissions.
- `GET /logs` requires `system.logs.read`. Filter by service, severity, date and search text. Sort by time, status, duration, service, severity or operation. Use the request ID to correlate a response with the operational event.
- The API records writes, errors, requests taking at least two seconds and failed service checks. It uses route patterns and omits request bodies, query strings, credentials and identities. The writer limits outstanding requests and prunes entries older than 30 days on an hourly check triggered by writes. Operational logging is best effort. For staff changes use the transactional Audit Trail. Host, proxy and browser logs remain separate.

## Jobs

`GET /jobs` returns recent mail outcomes and authorized publication and Odoo work. It includes at most 200 Odoo rows, 200 scheduled posts, 100 publication events and 100 mail results. Odoo visibility requires `odoo.read` and publication visibility requires `blog.read`. The guarded `POST /jobs/:id/retry` delegates to Odoo's existing version, lease, attempt and duplicate protection and requires `odoo.read`, `odoo.retry` and `system.jobs.retry`. Review Odoo status and eligible failures in [Forms](admin-dashboard.md#odoo-in-forms). Manage scheduled content through the article editor. Mail retries use the [email log](system-security-mail.md).

## Media controls

The file upload dashboard separates file rules, optimization, storage distribution and inventory into tabs. Rule edits use a dialog. The inventory tab requires `media.read`.

`GET /file-uploads` reports settings and stored object counts and bytes. `PATCH /file-uploads` requires `system.uploads.write`, a trusted origin and the current version. Rules apply to new uploads. The maximum sizes are 25 MiB for images, 5 MiB for SVG, 50 MiB for documents and 100 MiB for videos. Operators can lower caps, exclude supported formats and configure optional resizing and WebP or AVIF conversion. Upstream request size limits still apply. No existing asset is rewritten.

`GET /file-uploads/inventory` and `GET /file-uploads/usage/:id` require `media.read`. Inspect metadata and object presence in batches of 20. Matching names and sizes suggest duplicates. Check each asset and its references before any removal in Media Library. Storage providers vary in capacity reporting.

The operator can set `TASKEDIN_CLAMSCAN_PATH` to a trusted absolute scanner executable. A configured scanner must accept the file before storage. With no executable configured the dashboard reports scanning as disabled.

## Backup evidence

Keep backup storage and restore access with the backup operator. After the paired backup job, run `node infrastructure/scripts/system-backup-status.mjs <absolute-backup-directory> --verify` as that operator. Redirect successful JSON output to a temporary file and atomically replace the API's read-only receipt. Only expose this small receipt to the API via the absolute path in `TASKEDIN_BACKUP_STATUS_FILE`. Omit `--verify` for a lighter presence check. Verification reads the full artifacts in up to 100 recent backup directories.

The producer can provide operator-maintained `BACKUP_SCHEDULE_UTC` (HH:mm), `BACKUP_RETENTION` (1–365) and `BACKUP_LAST_RESTORE_TEST_UTC` (ISO UTC). These values describe the existing job and last rehearsal. They do not change the schedule. `GET /backups` requires `system.backups.read`. A missing configuration, malformed receipt, stale check, missing backup, incomplete pair, failed checksum and verified pair have distinct states. The freshness threshold is 36 hours. Checksum verification alone does not establish recoverability. Follow [Operations](operations.md) for isolated restore rehearsals. The dashboard never receives an archive or executes a restore.
