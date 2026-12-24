# One-time content transfer for v1.1.0

[Documentation](index.md) · [Database](database.md) · [Media](media.md) · [Staff access](administration.md)

This optional operator command runs once, separately from application deployment. The implementation is in [the database workspace](../../packages/database/scripts/content-release/cli.mjs). Only trusted database and storage administrators should use it during an approved maintenance window. The package contains unpublished material and editable website assets. Store it in a restricted private directory outside the checkout, release images and web root. Exchange its checksum independently.

```mermaid
flowchart LR
  A[Reviewed CMS database] --> B[Read-only export]
  M[Approved original files and variants] --> B
  B --> C[Private content.json and objects]
  C --> D[Plan on isolated restored copy]
  D --> E[Verify and approve]
  E --> F[Backup and freeze target writers]
  F --> G[Recompute plan for target]
  G --> H[Add missing media and check hashes]
  H --> I[Commit CMS transaction and receipt]
  I --> J[Restart and verify both locales]
```

## What changes

The command **replaces** authored tables, including destination-only rows. It covers pages and ordered sections, templates, renderer and block definitions, collections, navigation, footer, redirects, forms' request types, pricing, site and branding settings, popups, and the full Media Library with stored variants. Content identifiers come from the package. Embedded references in imported records remain aligned. A matched destination role retains its identifier and receives the packaged grants. Destination-only roles and permissions survive. Existing staff assigned to refreshed roles must sign in again.

| Profile      | Content rules                                                                                                                                                                                                                                       | Storage                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `production` | Exclude test pages `test`, `test2`, `test-block`, `test-feature-1`, test template `test_new` and dependent rows. Retain existing published policy pages and their sections, remapping known references. An unmatched published policy stops import. | S3-compatible public media bucket |
| `staging`    | Use all saved source records, including test pages, visibility and draft status. This can unpublish existing pages.                                                                                                                                 | Local media volume                |

The operation keeps destination staff, passwords, MFA, integration credentials and activation state, system and mail policies, logs, leads, requests, QR scan counts and analytics identifiers. It maps linked operational records or fails on missing references. It does not start email or CRM delivery. Unsaved editorial drafts on either side block the transfer. Preserve the destination's desired URLs using `PUBLIC_SITE_URL` and `ADMIN_SITE_URL`, or existing secure Site Settings origins when unset. API traffic uses the public origin and `/api/v1`. The website and Admin must both serve `/uploads/`. Package creation strips source actor IDs, storage locations, local identifiers for analytics and development origins in canonical URL fields.

Both profiles fill recognized missing labels and draft text, align article bodies with their authored sections, and omit unconfirmed address and WhatsApp values marked as pending. Export stops on an unresolved placeholder marker or an ambiguous article body. Draft guidance on access issues stays under legal review. The operation cannot approve policy content.

## Prepare the package

Use the v1.1.0 source tree, pinned Node.js 22 and locked dependencies. Generate the Prisma client with `corepack pnpm prisma:generate`. Run from the repository root. Configure the local development database and S3-compatible source as described in [configuration](configuration.md). Use only the reviewed, trusted source. Confirm that media passed the normal CMS upload checks and that published links, personal data, legal content and grants are approved. No personal account or submission data belongs in the transfer.

```sh
node --env-file=.env packages/database/scripts/content-release/cli.mjs export production /private/new-content
```

The directory must be new and absolute. The source is limited to the local development database on loopback and local S3-compatible storage. Record the returned `manifestSha256` and keep the complete directory together. Verify the package after unpacking. Do not edit the manifest or asset files. Prepare a separate export with `staging` for that profile.

## Review and apply

1. Restore a recent paired database and media backup on an isolated destination. Configure the intended environment, apply the reviewed v1.1.0 migrations, and keep external delivery off. Confirm migration names and table shapes match the export. Verify staff access before replacing content.
2. Use `NODE_ENV=production` and `APP_ENV=production` on the production runtime. Supply `DATABASE_URL`, HTTPS origins, `STORAGE_PROVIDER=s3`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and the appropriate `S3_FORCE_PATH_STYLE`. Require verified HTTPS, get and conditional put access, and public-read ACL support for the public media namespace. A rehearsal must use a separate private test environment with isolated storage. For the staging profile set `APP_ENV=staging` and use an existing absolute, writable `MEDIA_LOCAL_UPLOAD_DIR`. Use the destination secret manager and a read-only package mount.
3. Run the plan command. Inspect counts, protected policies, existing-only records, permission changes, linked records, new files and intended domain configuration. Review the individual records against the approved source and destination. The plan is a read-only inventory. The isolated apply tests referential constraints, media writes and rollback readiness.
4. Repeat the process for the actual destination only after the rehearsal passes. Stop API, worker and other writers during maintenance. Verify a fresh database and media recovery point and retain the prior application and configuration. In a restricted operator shell, set `PACKAGE_SHA` to the approved manifest hash and `PLAN_SHA` to the newly reviewed plan hash for this exact destination. A rehearsal plan is not interchangeable with a live plan.

```sh
node packages/database/scripts/content-release/cli.mjs plan production /private/new-content "$PACKAGE_SHA"
node packages/database/scripts/content-release/cli.mjs apply production /private/new-content "$PACKAGE_SHA" "$PLAN_SHA"
```

The command validates checksums, adds missing media without overwriting existing keys, checks for stale data under a database lock and replaces records in a serializable transaction. The audit receipt `cms.content-release.1.1.0` prevents reapplication. An identical retry reports `alreadyApplied`. A different manifest is rejected. A receipt confirms the earlier commit only. Check the running website independently.

## Recovery and validation

A failed transaction leaves no partial database replacement. Storage and PostgreSQL have independent commit boundaries. Newly written files may remain unreferenced after an interruption. Retain them for review, resolve conflicting keys without overwriting objects, and recompute the plan before retrying. Check the audit receipt after an ambiguous result. Never remove the receipt to force another transfer.

Restart the application with clean content caches and verify page order, both languages, canonical domains, policy links, media originals and variants, pricing, navigation, role permissions and linked requests. Verify no credentials or customer records changed and that integrations retained their intended state. If recovery is necessary, stop writers, restore the paired backup and previous release under an approved recovery decision, and repeat all checks before reopening traffic.
