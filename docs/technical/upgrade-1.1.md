# Upgrade from 1.0.0 to 1.1.0

[What's new](whats-new.md) · [Production procedure](production.md) · [One-time transfer](content-release.md) · [Verify the software](testing.md)

This guide separates the software upgrade from the one-time editorial replacement. IT owns the production operation. The release owner supplies the reviewed revision, the matching private content and media delivery, and the approved scope. Each target needs its own plan and recovery point.

## Choose the operation

| Operation                       | What changes                                                                                                       | What to verify                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy the applications         | The Public, Admin, API and worker images and their dependencies                                                    | All four manifests show 1.1.0. Verify the running image digests and revision before accepting the dashboard labels.                    |
| Apply pending migrations        | Tables, grants, constraints and selected stored layouts                                                            | Check each migration below. Rehearse against a restored database.                                                                      |
| Apply the 1.1.0 content release | Reviewed settings, page and template content, section order, media metadata and files, role definitions and grants | Match the specific package and target. Preserve target identities and operational history. Verify the final pages after cache refresh. |

Use [Content release](content-release.md) for this replacement. The [general composition sync](content-synchronization.md) has a narrower scope. It cannot transfer an entire site or its grants. Avoid running both against the same change.

```mermaid
flowchart TD
    Identity[Pin source and private package] --> Restore[Rehearse on a restored copy]
    Restore --> Plan[Review differences and references]
    Plan --> Review{Approved for this target?}
    Review -->|No| Stop[Resolve scope and regenerate plan]
    Review -->|Yes| Freeze[Drain requests and pause writers]
    Freeze --> Backup[Capture database and matching media]
    Backup --> Migrate[Apply pending migrations]
    Migrate --> Check[Verify package and target again]
    Check --> Match{Still matches?}
    Match -->|No| Hold[Keep traffic paused and reconcile]
    Match -->|Yes| Apply[Apply approved replacement once]
    Apply --> Verify{Content and access accepted?}
    Verify -->|No| Recover[Use the paired recovery decision]
    Verify -->|Yes| Open[Resume traffic and monitor]
```

## Review the seven migrations

The following migrations were added since 1.0.0. Apply only the pending set using the [database deployment workflow](database.md#deployment-workflow). Their effects may survive returning to previous images.

| Migration                                                                                                                            | Stored change                                                                                                                                                        | Rehearsal check                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Provider profiles](../../packages/database/prisma/migrations/20261217170500_provider_profiles/migration.sql)                        | Adds profiles for SMTP and Odoo, a live connection binding on delivery records and four new grants.                                                                  | Verify the [permission split](whats-new.md#review-access-before-enabling-providers) and that provider delivery remains under destination control. |
| [Intake repeats](../../packages/database/prisma/migrations/20261218183000_odoo_intake_repeats/migration.sql)                         | Adds duplicate windows, repeat tracking and delivery metadata. Existing submissions keep their previous eligibility.                                                 | Submit the same synthetic request twice in an isolated environment. Check the original receipt and the absence of a second delivery.              |
| [Pricing module links](../../packages/database/prisma/migrations/20261220110000_pricing_module_links_and_plan_removal/migration.sql) | Supports an icon and one destination per module. A removed plan can leave a historical quote with its snapshot and status.                                           | Inspect a prior quote and test the link of a retained module in both languages.                                                                   |
| [Image callouts](../../packages/database/prisma/migrations/20261222180000_merge_image_callouts/migration.sql)                        | Converts existing product spotlight callouts into the shared media split renderer in Page and Template snapshots.                                                    | Check localized callouts, section order, media and independent owners.                                                                            |
| [Editorial drafts](../../packages/database/prisma/migrations/20261224030000_editorial_draft/migration.sql)                           | Adds a private working copy for a Page or Template with an exclusive owner constraint.                                                                               | Save, reopen and publish a draft. Verify the previous live page stays visible until publication.                                                  |
| [Status panel hero](../../packages/database/prisma/migrations/20261224093000_merge_status_panel_hero/migration.sql)                  | Moves the retired hero to the shared Form Link Hero and updates affected draft and owner references.                                                                 | Verify the FAQ hero, support link, artwork, publication state and an affected draft.                                                              |
| [Related Articles](../../packages/database/prisma/migrations/20261224123000_related_articles/migration.sql)                          | Registers the Related Articles block for the existing blog listing renderer. Existing page and template snapshots are unchanged until the separate content transfer. | Check three distinct published recommendations in each language. The article being read must be absent.                                           |

## Review the content boundary

- **Production.** Exclude test pages and their test-only dependencies. Preserve publication of Privacy, Terms, Returns and Delivery. Compare the approved text and paths in Arabic and English. A development draft must not hide a live policy.
- **Acceptance environments.** Review the broader authored dataset separately. Keep each destination's existing staff accounts, requests and operational history. A larger test dataset does not authorize publishing those records to production.
- **Permissions.** Compare resulting grants by role key. Test an existing administrator, an editor with limited rights and a denied action. A role definition change can affect every staff member already assigned to that role.
- **Media.** Reconcile the files and database together. Verify original URLs, renamed aliases, responsive candidates and localized alt text. Compare stored files by key, length and digest. An identical filename alone cannot identify a file.
- **Environment.** Retain the destination's public, Admin and API origins, trusted hosts, storage configuration, authentication keys, connection profiles and integration switches. Keep email and CRM delivery isolated throughout the rehearsal.

For the production operation, follow the [activation and recovery sequence](production-runtime.md#activation-and-recovery). Keep writers paused until the target plan has been rechecked and the replacement verified. The public maintenance notice alone leaves API writes possible. After acceptance, retire the one-time plan and package from the deployment procedure. Later code updates preserve the site's editorial changes.

## Verify the result

| Scenario                                                     | Expected result                                                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Compare a published Home with its Template                   | The approved Block order and text appear on the Page. The Template can independently change without altering that saved composition.        |
| Open About and a Feature from the header and use Back        | Shared sections retain the same appearance after navigation and on a direct load. Repeat on a compact screen and desktop in both languages. |
| Open a legacy link, a renamed image and a responsive variant | Each resolves on the correct origin with the expected media type. A prior public image link remains usable.                                 |
| Visit a policy, an article and a missing URL                 | Published policies remain accessible. Article ownership and locale paths resolve correctly. Missing content returns a genuine 404.          |
| Sign in as restricted staff                                  | Allowed actions work. Direct API calls to unauthorized operations remain denied. Existing requests and their history are intact.            |

Keep acceptance evidence, including the selected target, package digest, reviewed grants and exceptions, outside Git. On failure, keep writes paused and follow the [recovery decision](production.md#recovery-decision). Replaying the import or reverting an image alone cannot recover overwritten records.
