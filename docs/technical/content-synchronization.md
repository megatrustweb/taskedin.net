# Guarded CMS content synchronization

For the 1.1.0 replacement of settings, authored content, roles and grants, use [Content release](content-release.md). The commands on this page support narrower composition transfers.

The `cms-content:sync` CLI moves a defined CMS composition set between databases with matching applied migration fingerprints. It is an operational data tool, separate from application deployment. A code release applies migrations and preserves server content by default; it does not automatically import a developer database.

The CLI lives in the backend workspace and connects directly with the selected `DATABASE_URL`. It is not an HTTP endpoint and does not use an Admin session/RBAC guard. Run it only from a controlled operator environment with the correct private database and storage configuration.

```mermaid
flowchart TD
    Source[Reviewed source composition] --> Export[Export records and referenced media]
    Export --> Dry[Dry run against destination]
    Dry --> Match{References and media compatible?}
    Match -->|No| Resolve[Resolve conflicts and repeat dry run]
    Resolve --> Dry
    Match -->|Yes| Review[Review plan, hashes and backup]
    Review --> Apply[Apply to matching local-media target]
    Apply --> Verify[Verify both locales and media integrity]
```

For a production object store, plan the media transfer separately. See [data paths](production.md#choose-a-data-path).

## Scope

Version 1 synchronizes renderer definitions, Block definitions, Templates, Template sections, Pages, Page sections, popup campaigns/targeting, and media referenced by that content. It excludes named retired/test identities defined in the source. Records existing only on the target are preserved; the plan's deletion set must be empty.

The tool does not clone staff, Roles, audit logs, service requests, Odoo logs, popup leads, site/Branding settings, navigation/footer, or every collection record. External links, Features, Blog, FAQ, Onboarding, Pricing, and taxonomy can participate in reference resolution through natural keys but are not all written by this version. Referenced target collection identities must already exist and match; unresolved/ambiguous references fail closed. Do not substitute a seed/reset to make a target import succeed.

Natural identities use stable domain keys where available: renderer/Block/Template keys, Page purpose plus English ancestry path, section owner plus ordering, and media storage key. Popup identity is its UUID. Changing a natural key can produce an insertion rather than a rename, and equal-looking labels do not guarantee equal identity.

## Commands

```text
corepack pnpm cms-content:sync export --output <absolute-new-file.tar.gz> [--source-commit <commit>]
corepack pnpm cms-content:sync dry-run --package <absolute-package> --plan-output <absolute-new-plan.json>
corepack pnpm cms-content:sync apply --package <absolute-package> --plan <absolute-plan.json> --confirm-package-sha <package-sha256> --confirm-plan-sha <plan-sha256>
corepack pnpm cms-content:sync fingerprint [--package <absolute-package>]
```

Paths must be absolute. Export requires a new `.tar.gz` filename; output and plan files are not overwritten. Flags with unknown names, duplicate flags, missing values, or invalid confirmation hashes are rejected. Confirmations must be lowercase 64-character SHA-256 values.

Each invocation prints a bounded JSON summary. Failure emits `CMS_CONTENT_SYNC_FAILED` with a nonzero exit code rather than raw database/content errors. Use the selected configuration and source-level checks to diagnose a failure without adding secrets to public logs.

## Reviewed transfer procedure

1. Validate the source database and content, including both languages, section schemas, references, and existing bytes. Generate the Prisma client for the selected checkout. Confirm that this checkout contains the migrations applied to both databases.
2. Export from the source environment into private storage. Record the returned package SHA-256, source commit, and manifest counts. The archive contains `manifest.json`, `records.json`, `references.json`, exact checksum declarations, and media members.
3. Transfer the unchanged archive through a private channel. Verify its SHA-256. On the target, select the target database and storage configuration explicitly; never leave the source connection active by accident.
4. Run `dry-run` on the target and retain the new plan privately. Inspect each `insert`, `update`, `noop`, and `preserve`, all reference mappings, media actions, and counts. A no-delete plan can still overwrite existing synchronized content.
5. Take and verify a paired database/media backup. Quiesce target CMS writers and worker activity as appropriate. If content changed after planning, produce and review a new plan.
6. Run `apply` using the exact reviewed package and `planSha256` values returned by the tool. The plan confirmation is the plan's canonical unsigned-content hash, not the raw plan file's byte hash.
7. Inspect the summary and target fingerprints, verify relevant Pages/Blocks/Templates/popups/media in the Admin and both public locales, and account for caches before resuming normal authoring. Retain the reviewed package, plan, and backup privately according to the environment's recovery policy.

For a Windows checkout, a scratch export directory can be resolved from the current repository:

```powershell
$syncDirectory = Join-Path (Get-Location) 'tmp/cms-sync'
New-Item -ItemType Directory -Force -Path $syncDirectory | Out-Null
$syncPackage = Join-Path $syncDirectory 'content.tar.gz'
corepack pnpm cms-content:sync export --output $syncPackage
```

Use a new filename on later runs. Keep retained recovery data separate from disposable scratch output. Do not include packages/plans/media archives in Git or application release bundles.

## Apply guards and media behavior

Archive verification rejects unsafe paths, duplicate/unexpected members, nonregular members such as symlinks, and checksum declaration/content mismatches. The export strips source actor/timestamp/storage-location fields where defined and rewrites recognized ID references through natural keys. It is a specialized format, not a general-purpose database backup.

Dry-run verifies matching applied-migration fingerprints, resolves target identities, validates section schemas/references, computes semantic target fingerprints, and verifies media sizes/hashes. Existing media with the same key but different bytes is a conflict, not an overwrite.

Apply stages media beneath the target local upload directory, verifies both confirmation hashes and migration state, then rechecks target drift inside a Serializable transaction before writing. Existing versioned entities increment their versions. Page parent dependencies determine insertion order. Files are promoted without replacing different existing bytes; a failed transaction rolls back newly promoted destinations. Staging bytes can remain after an early failure and must be reviewed before cleanup.

The current CLI apply implementation requires `MEDIA_LOCAL_UPLOAD_DIR` and creates local public media references. S3 source reads are supported through the adapter, but this apply path is not a generic S3 target writer. Filesystem promotion and the database cannot form one native atomic transaction; paired backup and failure handling remain necessary.

## Fingerprints and limits

`fingerprint` reports semantic content state for comparison. `--package` restricts selection to package natural keys. It is not a full backup integrity proof and does not establish equality of staff, settings, operational records, or all storage bytes.

Do not hand-edit a reviewed plan to bypass a conflict. A schema mismatch requires a reviewed migration reconciliation. A changed target row requires a new dry-run. Ambiguous identities require data investigation. Existing content updates are deliberate even when the CLI preserves target-only records and forbids deletion.

Source: [CLI](../../apps/backend-api/src/operations/cms-content-sync/cli.ts), [archive format](../../apps/backend-api/src/operations/cms-content-sync/package-archive.ts), [natural identities](../../apps/backend-api/src/operations/cms-content-sync/natural-keys.ts), [dry-run](../../apps/backend-api/src/operations/cms-content-sync/dry-run.ts), [apply](../../apps/backend-api/src/operations/cms-content-sync/apply-plan.ts), and [media staging](../../apps/backend-api/src/operations/cms-content-sync/media-stage.ts).
