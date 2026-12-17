# CMS deletion and archival

These staff-only routes use the API prefix `/api/v1`. The public site has no deletion endpoints. A permanent deletion has no in-app undo. Archiving is available separately for content that may be needed again.

```mermaid
flowchart TD
    Preview[Preview impact] --> Allowed{Permissions and dependencies clear?}
    Allowed -->|No| Resolve[Resolve blockers or archive if supported]
    Allowed -->|Yes| Choose[Review affected items and select mode]
    Choose --> Confirm[Submit token and explicit mode]
    Confirm --> Match{Review still current?}
    Match -->|No| Preview
    Match -->|Yes| Commit[Apply reviewed transaction]
```

## Review before deletion

Send `POST /cms/deletions/preview` with `kind` and the record UUID in `id`.

| Kind              | Identifier                                           | Required access                                                                     |
| ----------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `page`            | Page ID, including Feature details and Blog articles | `pages.write` and the associated `features.write` or `blog.write` for a detail page |
| `featureCategory` | Feature Category ID                                  | `features.write`                                                                    |
| `blogCategory`    | Blog Category ID                                     | `blog.write`                                                                        |
| `blogTag`         | Blog Tag ID                                          | `blog.write`                                                                        |

The response contains the original `kind` and `id`, a review `token`, and these fields.

| Field             | Meaning                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `assigned`        | Features or articles directly assigned to this category or tag, including scheduled articles and articles without a Page        |
| `blockers`        | Destinations that must be corrected before any deletion of this record                                                          |
| `cascadeBlockers` | Other destinations that would be broken by deleting the assigned items. Moving or unassigning the items can still be available. |
| `canDelete`       | The staff member has the required deletion privileges for this record                                                           |
| `canCascade`      | The staff member can delete every assigned item and its owning Page                                                             |

Entries carry `id`, `kind`, `titleAr`, `titleEn`, and optional `pageId` and `status`. References are grouped by owner, so a Page using a Feature in multiple sections appears once. Restricted destinations receive a generic title. The UI must check both privileges and blockers.

Deleting published or scheduled content also requires `pages.publish` and the applicable `features.publish` or `blog.publish`. A cascade checks Page and content privileges for all affected items. Reassignment and unassignment use the corresponding taxonomy write permission.

## Confirm the reviewed operation

Send `POST /cms/deletions/confirm` with the same `kind`, `id` and `token`, plus one explicit `mode`.

| Mode       | Allowed target                | Effect                                                                                                                                                      |
| ---------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `delete`   | Page or unused taxonomy entry | Permanently removes the record and owned data                                                                                                               |
| `move`     | Assigned category or tag      | Requires a different, existing `targetId` of the same kind. Transfers assignments and removes the source. Existing target tag assignments are deduplicated. |
| `unassign` | Assigned category or tag      | Clears category membership or removes the selected tag only, preserving the items and all other tags                                                        |
| `cascade`  | Assigned category or tag      | Permanently deletes the assigned Features or entire articles, their Pages and the source category or tag. Articles carrying other tags are also deleted.    |

Omit `targetId` except for a move. Success returns `{ id, count }`. The count is one for Page deletion or the number of direct taxonomy assignments affected. A transfer or unassignment increments the affected Page versions. Page deletion removes owned section snapshots, Feature records, card presentations and generated slug aliases. The service explicitly deletes the linked Blog record so it cannot be left detached. Shared media, source Templates and Block definitions remain intact.

## Dependency and concurrency checks

The scan covers parent relationships, navigation, footer, FAQ links, popup targets, managed content and configuration, Template sections, Block defaults, and Feature card presentations. It checks structured IDs, local URLs, same-origin links, managed rich text, and category or tag filter URLs in Arabic and English. A generated redirect belongs to its Page through `aliasPageId`. A manual redirect pointing at a generated alias is still a dependency and the preview includes its source path. External bookmarks and arbitrary executable text cannot be inspected by the CMS.

Preview runs against a repeatable database snapshot. Its token binds the staff ID, target, assignment and version data, and identified dependencies. Confirmation takes fail-fast PostgreSQL write locks on the relevant tables because many references live in JSON. Reads remain available. The service recalculates the plan, checks permissions, applies the selected operation, checks affected row counts, and writes the audit log in a single transaction. A failure rolls back the entire request. Successful confirmation triggers public route and collection cache invalidation.

| Response                      | Client action                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------ |
| 400 `DELETION_MODE_INVALID`   | Choose an available operation and supply a replacement only for a move.        |
| 403                           | Check the staff role and publishing permissions.                               |
| 404                           | Refresh the list. The source no longer exists.                                 |
| 409 `DELETION_IN_USE`         | Resolve the identified references or choose a non-cascading mode if available. |
| 409 `DELETION_PREVIEW_STALE`  | Fetch a fresh review and ask the staff member to confirm the changed impact.   |
| 409 `DELETION_TARGET_MISSING` | Refresh the replacement choices.                                               |
| 409 `DELETION_BUSY`           | Another edit is in progress. Refresh the preview before trying again.          |

Legacy `DELETE /content/{feature-categories|blog-categories|blog-tags}/:id` routes remain limited to unused records. They reject both direct assignments and managed references. They cannot cascade or transfer items.

## Templates and Blocks

Use `PATCH /cms/templates/:id/status` with `templates.write` or `PATCH /cms/blocks/:id/status` with `blocks.write`. Send `expectedVersion` and `status` set to `ARCHIVED` or `ACTIVE` to archive or restore. These changes preserve existing snapshots. Active Custom Code on published Pages depends on the live Block status, so archiving that Block returns `409 BLOCK_IN_USE_PUBLIC_CODE` until the live sections are removed or disabled. Section removal changes only the selected composition. Neither Template nor Block identities have a permanent deletion route.

## Verification

Unit tests exercise the permission, link, mode, archive, cache and legacy endpoint contracts. The [PostgreSQL integration suite](../../apps/backend-api/src/cms/deletions/deletions.postgres.test.ts) opts in only when `DELETION_FIXTURE_DATABASE` names a dedicated migrated local QA database and `DATABASE_URL` points to that same database. It verifies the connected database before creating fixtures and cleans up only records belonging to the run. Keep ordinary development and staging databases out of the integration test environment.
