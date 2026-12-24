# Database

See [Upgrade from 1.0.0](upgrade-1.1.md) for the migration sequence and [Content release](content-release.md) for the separate editorial dataset.

PostgreSQL is the source of truth for CMS content, staff access, submissions, integration outcomes, and audit events. The [Prisma schema](../../packages/database/prisma/schema.prisma) generates the private workspace client at `packages/database/generated/prisma-client`, imported through `@taskedin/database/client`.

## Model map

| Domain                    | Models                                                                                                       | Important relationships                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Staff access              | `StaffUser`, `Role`, `Permission`, `RolePermission`, `PasswordResetToken`                                    | One Role per staff account; explicit Role/permission join; hashed reset tokens       |
| Audit                     | `AuditLog`                                                                                                   | Optional actor/entity identity, bounded metadata, timestamps                         |
| Site configuration        | `SiteSettings`, `BrandingSettings`, `ExternalLink`, `PublicRedirect`                                         | Singleton settings/Branding keys; independently managed active destinations          |
| Composition               | `WidgetDefinition`, `BlockDefinition`, `Template`, `TemplateSection`, `Page`, `PageWidget`, `EditorialDraft` | Registered renderers; ordered snapshots; explicit source lineage and versions        |
| Media                     | `MediaFile`, `MediaFolder`                                                                                   | Unique storage key, soft deletion, localized metadata, folder tree                   |
| Public navigation         | `NavigationItem`, `FooterSection`                                                                            | Ordered tree/footer, locale visibility, managed destination references               |
| Blog                      | `BlogPost`, `BlogCategory`, `BlogTag`, `BlogPostTag`                                                         | Optional unique Page relation, taxonomy, publication/scheduling metadata             |
| Features                  | `Feature`, `FeatureCategory`                                                                                 | Unique required Page, optional category, shared category images and icons            |
| Pricing                   | `PricingPlan`, `PricingModule`, `PricingPlanModule`, `PricingComparisonRow`                                  | Nullable decimal prices, managed CTA key, module joins, structured comparison values |
| FAQ                       | `FAQItem`, `FAQCategory`                                                                                     | Publication, ordering, optional related Page/external destination                    |
| Onboarding                | `OnboardingVideo`, `OnboardingCategory`                                                                      | External/uploaded video, thumbnail, category, publication                            |
| Campaigns                 | `PopupCampaign`, `PopupCampaignTargetPage`, `PopupTypeDefaults`, `PopupLeadSubmission`                       | Targeting relations, public revision, separate lead workflow                         |
| Requests and integrations | `RequestType`, `FormSubmission`, `OdooSettings`, `OdooSyncLog`, `IntegrationProfile`                         | Request identity, routing, encrypted providers, eligibility, leases and outcomes     |
| App downloads             | `AppDownloadQrMetric`                                                                                        | One metric record per Page section, platform counters                                |

```mermaid
erDiagram
    Role ||--o{ StaffUser : assigned
    Role ||--o{ RolePermission : grants
    Permission ||--o{ RolePermission : defines
    WidgetDefinition ||--o{ BlockDefinition : renders
    BlockDefinition ||--o{ TemplateSection : snapshots
    Template ||--o{ TemplateSection : owns
    Template ||--o{ Page : source
    Page ||--o{ PageWidget : owns
    BlockDefinition ||--o{ PageWidget : identifies
    Page ||--o| Feature : metadata
    Page ||--o| BlogPost : article
    RequestType ||--o{ FormSubmission : categorizes
    PricingPlan o|--o{ FormSubmission : requested
    RequestType o|--o{ PricingPlan : overrides
    FormSubmission o|--o{ OdooSyncLog : delivery
    PopupLeadSubmission o|--o{ OdooSyncLog : delivery
    FormSubmission o|--o{ IntakeRepeat : repeats
    PopupLeadSubmission o|--o{ IntakeRepeat : repeats
    PopupCampaign ||--o{ PopupLeadSubmission : captures
```

## Page ownership and references

`PublicRedirect.aliasPageId` ties generated Arabic aliases to a Page with cascading removal. Editorial redirects have no owner and remain independent. `Feature.categoryId` is nullable so existing Features can keep their Pages when a category is removed. The foreign key still restricts category removal until memberships have been explicitly resolved. Image IDs in Page SEO and sharing JSON reference Media Library files without transferring ownership. See [CMS deletion and archival](cms-deletions.md) for transactional checks.

## Feature Category media

The [category media migration](../../packages/database/prisma/migrations/20261217000100_feature_category_media/migration.sql) adds two nullable, indexed references from `FeatureCategory` to `MediaFile`. The card image uses `imageMediaId` and the icon image uses `iconMediaId`. The gallery fallback uses `iconKey`, which defaults to `layers` on existing and new categories. The migration leaves existing content and media assignments untouched.

Both foreign keys restrict file deletion while a category references the file. Deleting the category releases its references and preserves the shared media. Category writes acquire shared row locks on the selected assets in ID order, validate public image availability, and persist the category with its audit event in one transaction. The Media Library takes an exclusive row lock before checking references and marking files deleted. This also protects soft deletion, where a foreign key alone would allow a linked asset to become unavailable.

Category updates compare the editor's original `updatedAt` in the write predicate. Changes become visible through the public Features collection and its cache invalidation path. Page and Template snapshots retain references to the category by ID.

## Status and concurrency

Pages and most published collections use `DRAFT`, `PUBLISHED`, and `ARCHIVED`. Renderer/Block/Template section states use `DRAFT`, `ACTIVE`, and `ARCHIVED`. Popup campaigns have their own status/kind/target enums. Staff accounts are `ACTIVE`, `DISABLED`, or `ARCHIVED`. Request workflow status (`NEW`, `IN_PROGRESS`, `RESOLVED`) is distinct from Odoo delivery status (`PENDING`, `RETRYING`, `SUCCESS`, `FAILED`).

The [popup events migration](../../packages/database/prisma/migrations/20261216000100_popup_events_and_defaults/migration.sql) retires the two disjoint-target guards without rewriting campaign records. The existing config JSON stores the optional trigger. `PopupTypeDefaults` is keyed by the existing type enum and stores the validated creation snapshot. Treat an absent row as version zero. Before reverting to a single-campaign reader, reconcile overlapping active campaigns and any new trigger fields.

Optimistic `version` values detect concurrent edits. Staff `sessionVersion` invalidates old sessions. Template `revision` and source lineage track applied presets. Popup `publicRevision` changes the public campaign context/dismissal identity. These counters serve different contracts and must not be collapsed.

`NavigationItem.version` and `FooterSection.version` default to `1`. Their additive migration preserves existing content, relationships, and order. Content, parent, visibility, and reorder writes check the supplied version and increment it transactionally with the audit record. Reorder validates a complete sibling set (navigation) or the complete section set (footer).

JSON fields hold structured bilingual section content, config, theme/header settings, SEO, and selected integration snapshots. Their database JSON type does not permit unrestricted client data: DTOs and shared schemas are the application boundary. Preserve both locale values and never overwrite independent authoring with automatic translation.

Foreign keys use a mix of cascade, restrict, and set-null behavior. Source Templates and Blocks use restrictive dependencies to preserve composition history. Additional migration SQL supplies constraints not fully expressed in the Prisma file, including root-folder uniqueness. Review the [migration history](../../packages/database/prisma/migrations) when changing those policies.

## Plans and quotes

The section JSON owns plan order and comparison content. The presence of `comparisonGroups`, even an empty array, supersedes the read-only `PricingComparisonRow` catalogue for that section. Local cells and column settings use immutable plan IDs. A deleted module suppresses its linked groups while preserving editorial content for reassignment.

`PricingPlan.pricingType` defaults to `REQUEST_QUOTE` for existing and new records. The migration retains all decimal amounts. Only `FIXED` and `STARTING_FROM` expose those values publicly. The public renderer fetches the current pricing collection without reusing a cached price. Each module can reference an image in the Media Library, select a gallery icon and point to an internal page or an external URL. The library blocks removal of a linked file.

A quote uses the active `pricing_quote` request type unless the plan specifies another active type. The server stores the selected plan, bilingual plan and module names, team size and message at submission time. A check constraint pairs the snapshot and stage. Permanent plan deletion sets the optional plan reference to null, keeps the quote history and clears legacy cells keyed to that plan. The idempotency key and a server-side fingerprint prevent duplicate submissions. Quote stage changes compare the expected version, increment it and write an audit entry in one transaction. Odoo delivery status remains independent.

## Integration profiles

The [provider migration](../../packages/database/prisma/migrations/20261217170500_provider_profiles/migration.sql) creates inactive `IntegrationProfile` rows for `odoo` and `smtp`. Each versioned row holds an optional authenticated ciphertext. The [encryption helper](../../packages/database/scripts/profile-encryption.ts) binds it to the environment, provider ID and version. SMTP uses a saved profile when present and retains its separate delivery policy. Odoo uses `binding` for the selected connection, `active` for external activation, `rotating` for exclusive renewal, and `checkedAt`, `checkCode` and `fields` for a bounded check result. Decryption requires the matching server key.

The migration adds nullable `liveBinding` and a dispatch index to `OdooSyncLog`. A live binding requires a CRM lead, a route and a mapping with simulation off. Existing rows receive no binding. Manual connection saves assign a new binding. Token renewal preserves the binding. Older requests cannot be retargeted by a profile change.

## Odoo delivery records

The [routing migration](../../packages/database/prisma/migrations/20261215000200_odoo_simulation/migration.sql) creates a disabled singleton `OdooSettings` row with a positive version, selected routes and an allowlisted field mapping. Its `enabled` flag controls simulation. Credentials are stored separately. No backfill or seed is required.

A new Contact or Pricing request commits its log with the same unique reference. For Contact retries, `payloadSnapshot` contains a fingerprint instead of a second copy of customer details. Quotes keep their fingerprint in `quoteSnapshot`. The Admin test action creates a separate `FormSubmission` with `odooTest=true`, excluded from standard Forms and request statistics.

The [intake migration](../../packages/database/prisma/migrations/20261218183000_odoo_intake_repeats/migration.sql) adds configurable duplicate windows, optional retry overrides and campaign IDs to the policy. Both sources have an indexed content hash, repeat counter and last repeat time. Historical hashes remain null. Each additional request key in a matching window creates an `IntakeRepeat` alias with its own fingerprint. A check constraint binds each alias and each delivery log to exactly one source. A popup delivery uses a namespaced log key. Live verification records `verifiedAt` only after a matching read.

Eligible CRM logs capture `routeKey` and `mapping`. A simulation marker or live binding identifies the delivery mode. Indexes support due-time and lease scans. The worker claims and finishes attempts with versioned conditional updates. `retryAt` schedules pending work, `leaseUntil` bounds a claim and `needsReview` blocks automatic and staff replay of uncertain results. Each completed attempt updates both statuses and writes an audit event in the same transaction. See [Odoo delivery](integrations-and-jobs.md#odoo-delivery).

## Development workflow

```sh
corepack pnpm prisma:validate
corepack pnpm prisma:generate
corepack pnpm prisma:migrate:dev
corepack pnpm composition:verify
```

Create migrations in a dedicated development database. Inspect the generated SQL, existing data implications, constraints, and rollback compatibility before committing it. Keep previously applied migrations immutable. Commit the schema and new migration together; do not commit the generated client or local database files.

`composition:verify` checks composition data against the selected database. It is an inspection step, not a substitute for migrations or content review.

## Deployment workflow

The [Related Articles migration](../../packages/database/prisma/migrations/20261224123000_related_articles/migration.sql) registers the missing Block on installations with the existing `blog_listing` renderer. It preserves any existing defaults, archive status, Templates and Pages. New development databases receive the Block and starter composition through the seed. For existing content, follow the [Blog Post authoring workflow](page-builder.md#blog-post-sections).

```sh
corepack pnpm prisma:migrate:deploy
```

This applies committed pending migrations. Normal releases do not seed, reset, recreate the database, or replace media. The release controller runs migration against the existing server configuration after taking a paired backup. Prefer changes compatible with the currently running and previous application versions when possible. Restoring previous images does not undo a schema migration; the recovery decision must account for that schema.

Do not run `migrate dev`, `db push`, or a reset against staging/production as a release shortcut. If migration state is inconsistent, inspect status and resolve the specific cause with a reviewed recovery procedure; never delete migration history to suppress an error.

## Starter seed

```sh
corepack pnpm db:seed
```

The seed initializes permission/system-role catalogues, renderer/Block/Template catalogues, settings, starter Pages and collections, media metadata/bytes, managed links, and configured local staff. First-run logic is based on existing site settings. Some subsequent passes deliberately upgrade recognized legacy starter content and catalogues; the seed is therefore not a general read-only or fully content-preserving operation.

Staff accounts are created only when their seed email/password variables are supplied. Existing accounts are not assigned a password by a missing configuration value. Starter media and company/legal/pricing placeholders are development content and require independent review before public use. A successful seed does not establish approved official content.

For controlled movement of existing Page/Block/Template content, use [Content synchronization](content-synchronization.md). It has a narrower explicit scope and hash/drift guards. For recovery, restore matched database and media backups as described in [Operations](operations.md).

## Editorial working copies

The [editorial migration](../../packages/database/prisma/migrations/20261224030000_editorial_draft/migration.sql) adds a private working copy for an active Page or Template. Two unique foreign keys and an exclusive-owner check enforce one copy per owner. The stored JSON uses the editorial write contract, with owner and draft versions and a staff ID for concurrency and auditing. Public reads never join this table. Deleting an owner cascades to its draft. Applying the migration leaves all existing owners untouched.
