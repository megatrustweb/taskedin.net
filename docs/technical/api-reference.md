# API reference

The public document proxy uses `GET /api/v1/public/route-resolution?path=...`
for a lightweight, no-store routing decision. It returns only a strict
`redirect` (safe internal target and status), `found` (pathname/language), or
`missing` (language) envelope. Editorial redirects take priority over existing pages. An old Arabic slug redirects only when no published page now uses the path. These generated redirects preserve query parameters.
Automatic secondary-language fallbacks carry `preserveSearch: true`; managed
redirects retain their configured query behavior. The resolver shares published
Home and path-segment predicates with the page reader and never projects sections,
media, metadata, staff, or page content.

All controller routes below are relative to `/api/v1`. The API returns endpoint-specific JSON objects, arrays, or collection envelopes; there is no universal success envelope. CSV export is a text response. Treat [controller DTOs](../../apps/backend-api/src) and shared schemas as the precise payload contract.

Local OpenAPI is available at `/api/v1/docs` only when `SWAGGER_ENABLED=true` and `APP_ENV` is development/test. Configuration rejects Swagger exposure in staging/production. This reference documents the endpoint families without requiring a deployed schema endpoint.

## Find a route

```mermaid
flowchart TD
    Client[HTTP client] --> Base["/api/v1"]
    Base --> Public["/public and public form submissions"]
    Base --> Login["/auth"]
    Base --> CMS["/cms, /content and /settings"]
    Base --> Files["/media"]
    Base --> Ops["/system and administration"]
    Public --> Visitors[Published reads and validated submissions]
    Login --> Sessions[Session and account lifecycle]
    CMS --> Staff[Staff permissions and domain checks]
    Files --> Staff
    Ops --> Staff
```

[Sessions](#health-and-staff-session) · [Public endpoints](#public-read-and-submission-api) · [CMS](#pages-blocks-and-templates) · [Settings](#collections-navigation-and-settings) · [Administration](#administration)

## Authentication, validation, and errors

Protected routes accept the `taskedin_admin_session` HTTP-only cookie or a valid `Authorization: Bearer <token>` header. The browser login response returns staff and session expiry, not a browser-readable access token. Global guards reload the active staff account, Role, permissions, session version, and revocation status. Public endpoints are explicitly marked public; lack of a permission decorator does not remove global authentication.

Requests use DTO validation with whitelisting and rejection of unknown fields. Shared Zod schemas and domain services impose further nested content rules. Query numbers are transformed only where their DTO defines it. Lists differ in pagination and filter support; do not assume a common query shape across resources.

Errors include `statusCode`, `timestamp`, and an endpoint-specific `message`, with structured `code`/`issues` where supplied. Strict validation produces:

```json
{
  "code": "VALIDATION_FAILED",
  "message": "Review the highlighted fields.",
  "issues": [{ "code": "INVALID_CHOICE", "path": "country" }],
  "statusCode": 400,
  "timestamp": "<ISO-8601 timestamp>"
}
```

Some controllers use Nest's standard validation message arrays instead. Clients must tolerate both while displaying safe messages. Unexpected exceptions become a generic HTTP 500 response. Typical statuses are 400 for invalid input, 401 for authentication, 403 for missing access, 404 for missing/unavailable content, 409 for stale versions or domain conflicts, 429 for throttling, and 503 for failed readiness. A bounded structured 429 cooldown also sets `Retry-After`. POST handlers use Nest's default status unless explicitly overridden; do not assume all successful POSTs return 200.

## Health and staff session

| Method | Path                    | Access and contract                                                            |
| ------ | ----------------------- | ------------------------------------------------------------------------------ |
| GET    | `/health`               | Public liveness                                                                |
| GET    | `/health/ready`         | Public readiness; probes PostgreSQL and configured Redis                       |
| POST   | `/auth/login`           | Public; `{ email, password, rememberMe? }`; sets session cookie                |
| POST   | `/auth/logout`          | Staff; revokes current session; cookie transport requires trusted Admin Origin |
| GET    | `/auth/session`         | Staff and `sessionExpiresAt`                                                   |
| GET    | `/auth/me`              | Current authenticated staff                                                    |
| PATCH  | `/auth/profile`         | Own `{ displayName, expectedVersion }`                                         |
| POST   | `/auth/change-password` | Own `{ currentPassword, newPassword }`; replaces session                       |
| POST   | `/auth/forgot-password` | Public; `{ email }`; bounded generic response                                  |
| POST   | `/auth/reset-password`  | Public; `{ token, password }`; one-time reset                                  |
| GET    | `/dashboard/overview`   | Authenticated; optional `range`; permission-filtered overview                  |

Source: [auth controller](../../apps/backend-api/src/auth/auth.controller.ts), [auth DTOs](../../apps/backend-api/src/auth/dto/auth.dto.ts), and [health controller](../../apps/backend-api/src/health/health.controller.ts).

## Public read and submission API

| Method | Path                                         | Contract                                                                                            |
| ------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------- |
| GET    | `/public/bootstrap`                          | Site, Branding/theme/header, navigation, footer, active destinations, and public context            |
| GET    | `/public/page-by-path`                       | `path` query, default `/`; resolved language, published Page composition, media, and optional popup |
| GET    | `/public/not-found`                          | Optional `language=ar                                                                               | en`; managed not-found presentation |
| GET    | `/public/pages/tree`                         | Route-reachable Page tree with per-locale availability                                              |
| GET    | `/public/features`                           | Public Feature collection and referenced media                                                      |
| GET    | `/public/blog`                               | Filtered/paginated Blog response; query described below                                             |
| GET    | `/public/faqs`                               | Published FAQ items/categories and public references                                                |
| GET    | `/public/onboarding`                         | Published tutorials, categories, and referenced media                                               |
| GET    | `/public/pricing`                            | Published plans, modules, image references and comparison cells for published plans                 |
| GET    | `/public/request-types`                      | Active contact request types, excluding the reserved `pricing_quote` key                            |
| GET    | `/public/redirect`                           | `path`, optional `language`; validated redirect destination/status                                  |
| POST   | `/public/forms/service-request`              | Contact returns `id`, workflow and sync status, and enqueue outcome. Quotes return `{ id }`.        |
| POST   | `/public/popup-leads`                        | Separate contact-popup lead workflow                                                                |
| GET    | `/public/app-download/:pageWidgetId/scan`    | Validated download section, platform result, scan accounting; no-store                              |
| GET    | `/public/app-download/:pageWidgetId/options` | Available managed platform destinations; no-store                                                   |
| GET    | `/public/custom-code/:pageWidgetId`          | Optional `language`; validated published sandbox source; no-store                                   |

[Public media](../../packages/shared-types-validation/src/public-media.ts) and popup artwork may include `imageRevision`, a positive safe integer derived from the Media Library record's last update in milliseconds. Use it to key optimized image copies while keeping `url` unchanged. The API supplies it for PNG, JPEG, WebP and AVIF files with a library UUID or public design checksum, including [named aliases](media.md#filename-changes-and-existing-links). This requires a matching MIME type, a valid update time and no managed variants. Offer popup icons in `benefitImages` retain `id` and `url`. The API can also supply a small managed `variant` for the 26px slot or the pair `mimeType` and `imageRevision` for on-demand optimization.

`GET /public/features` returns `items`, `categories`, `indexPage` and `media`. The index summary provides the published, reachable Features route and localized slugs, or `null` when unavailable. Category cards use the localized category slug as the `category` filter on that route. A category appears when it has a publicly reachable Feature or an active card on a reachable published Page. Draft-only references remain private.

Each [public category](../../packages/shared-types-validation/src/public-feature.ts) includes its bilingual names, descriptions and slugs, plus `imageMediaId`, `iconMediaId` and the gallery fallback `iconKey`. The same fields are available on `items[].category` when assigned. The response includes available referenced files once in `media`.

Blog query fields are `language`, `q` (maximum 120 characters), `category`, `tag`, `page` (minimum 1), `pageSize` (1–24; default 6), `featuredLimit` (0–6; default 3), optional `pageId`, and comma-separated `ids` containing up to three UUID v4 values. Unknown query fields are rejected.

For article details, pass `relatedLimit=3` with a valid `pageId` to include `relatedItems`. Other limits and requests for related items without a Page ID are rejected. The [ranked selection](public-website.md#blog-post-v2) returns up to three distinct published cards on reachable `BLOG_POST` Pages, excluding the requested Page. Their covers share the response's deduplicated `media` array. Missing or unpublished articles produce an empty selection. The detail record, pagination and featured list remain independent. Omitting the parameter skips ranking and omits the field.

Contact requests require `fullName` (2–160), `email` (maximum 220), `country` (canonical ISO code), active `requestTypeId` (UUID), and `message` (20–4000). Optional fields are `companyName`, `phone`, `city`, up to three `attachmentMediaIds` (UUID v4), `captchaToken` and a UUID v4 `idempotencyKey`. Existing attachment IDs must reference allowed nondeleted media. The controller has no public upload endpoint.

Reuse the same Contact key for identical retries. A replay returns the saved ID and statuses with `enqueue.queued=false`. Changed fields or attachment IDs with that key return 409. Without a key each submission receives a new reference. The enqueue flag reports only the immediate queue acknowledgement.

Sending `pricingPlanId` selects the [quote contract](../../packages/shared-types-validation/src/phase-4b.ts). Supply `fullName`, `companyName`, `email`, `phone`, `country`, integer `teamSize` (1–10,000,000) and a UUID v4 `idempotencyKey`. Optional fields are `pricingModuleIds` (up to 100 distinct IDs linked to the selected plan), `message` (maximum 4000) and `captchaToken`. The server resolves the request type from the published quote plan. Reuse the same key for retries of the same request. Changed details with an existing key return 409.

[Popup scheduling](public-website.md#popup-scheduling) accepts `config.trigger` as `{"type":"DELAY"}` or `{"type":"SCROLL","percent":50}`. The public projection exposes the trigger at the top level. Missing triggers retain the existing delay. The overlap endpoint returns advisory matches. Type defaults use the campaign write schema and cannot change the route's type. The API preserves the `kind` wire field for compatibility.

Popup leads require campaign ID/public revision, Page ID, language, idempotency UUID, first/last name, phone, email, company, and role. Context is validated against the active campaign and public Page. See [Integrations and jobs](integrations-and-jobs.md).

The public Next.js `/app-download/:pageWidgetId` route consumes the scan API and redirects or offers a chooser. The `/_sandbox/custom-code/:pageWidgetId` handler serves the isolated document; it is a frontend handler, not a staff API.

Source: [public controller](../../apps/backend-api/src/public/public.controller.ts), [public DTOs](../../apps/backend-api/src/public/dto/public.dto.ts), [popup DTO](../../apps/backend-api/src/popup-leads/dto/public-popup-lead.dto.ts), and [shared public contracts](../../packages/shared-types-validation/src/index.ts).

## Pages, Blocks, and Templates

The two editorial POST endpoints and the private preview creation endpoint accept JSON up to 1 MiB for grouped changes. Other JSON requests retain the normal 100 KiB limit.

For each owner, `GET /cms/pages/:id/editorial` or `GET /cms/templates/:id/editorial` returns its private working copy for authorized editors. Version zero means no saved copy. POST to the same path with `ownerVersion`, `draftVersion`, the existing `draftId` if applicable and an `intent` of `draft` or `publish`. Use POST to the corresponding `/editorial/discard` with the draft ID and version after explicit confirmation. Page writes require domain access and `pages.write`. Section writes require `page_builder.write`, Template application requires `templates.read`, and publication requires `pages.publish` and the matching collection publish permission. Template writes require `templates.write`. See the [typed document](../../apps/backend-api/src/cms/editorial/editorial.dto.ts).

For a `BLOG_POST`, `GET /cms/pages/:id/preview-data` additionally requires `blog.read` alongside `pages.read`. The authenticated response includes the linked `page.blogPost` presentation fields when available, with cover and inline images in the media collection. Missing access returns 403. Public article requests continue to use the published collection filtered by Page ID. The [Blog Post section contract](page-builder.md#blog-post-sections) describes the existing section write payload extensions.

| Methods | Paths                                                                                                                                                                                   | Required permission                                                                      |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| GET     | `/cms/pages`, `/cms/pages/options`, `/cms/pages/slug-availability`, `/cms/pages/:id`, `/cms/pages/:id/preview-data`                                                                     | `pages.read`                                                                             |
| POST    | `/cms/pages`                                                                                                                                                                            | `pages.write`                                                                            |
| PATCH   | `/cms/pages/:id`                                                                                                                                                                        | `pages.write`                                                                            |
| PATCH   | `/cms/pages/bulk-status`                                                                                                                                                                | `pages.publish`                                                                          |
| POST    | `/cms/pages/:id/publish`, `/cms/pages/:id/unpublish`                                                                                                                                    | `pages.publish`                                                                          |
| POST    | `/cms/pages/:id/apply-template`, `/cms/pages/:id/sections`                                                                                                                              | `page_builder.write`                                                                     |
| PATCH   | `/cms/pages/:id/sections/reorder`, `/cms/pages/:id/sections/:sectionId`, `/cms/pages/:id/sections/:sectionId/visibility`                                                                | `page_builder.write`                                                                     |
| POST    | `/cms/pages/:id/sections/:sectionId/duplicate`                                                                                                                                          | `page_builder.write`                                                                     |
| POST    | `/cms/pages/:id/sections/history`                                                                                                                                                       | `page_builder.write` and the applicable editorial write permission                       |
| DELETE  | `/cms/pages/:id/sections/:sectionId`                                                                                                                                                    | `page_builder.write`; version preconditions in query                                     |
| POST    | `/cms/deletions/preview`, `/cms/deletions/confirm`                                                                                                                                      | [Record-specific write and publishing permissions](cms-deletions.md)                     |
| PATCH   | `/cms/blocks/:id/status`                                                                                                                                                                | `blocks.write`                                                                           |
| GET     | `/cms/blocks`, `/cms/blocks/:id`                                                                                                                                                        | `blocks.read`                                                                            |
| GET     | `/cms/blocks/:id/usage/pages`                                                                                                                                                           | `blocks.read` and `pages.read`, with Feature and Blog read scopes for their detail Pages |
| GET     | `/cms/blocks/:id/usage/templates`                                                                                                                                                       | `blocks.read` and `templates.read`                                                       |
| PATCH   | `/cms/blocks/:id`                                                                                                                                                                       | `blocks.write`; defaults only                                                            |
| GET     | `/cms/templates`, `/cms/templates/key-availability`, `/cms/templates/:id`, `/cms/templates/:id/dependencies`                                                                            | `templates.read`                                                                         |
| POST    | `/cms/templates`, `/cms/templates/:id/duplicate`, `/cms/templates/:id/sections`, `/cms/templates/:id/sections/:sectionId/duplicate`                                                     | `templates.write`                                                                        |
| POST    | `/cms/templates/:id/sections/history`                                                                                                                                                   | `templates.write`                                                                        |
| PATCH   | `/cms/templates/:id`, `/cms/templates/:id/status`, `/cms/templates/:id/sections/reorder`, `/cms/templates/:id/sections/:sectionId`, `/cms/templates/:id/sections/:sectionId/visibility` | `templates.write`                                                                        |
| DELETE  | `/cms/templates/:id/sections/:sectionId`                                                                                                                                                | `templates.write`; version preconditions in query                                        |
| GET     | `/cms/app-download-metrics/:subjectId`                                                                                                                                                  | `pages.read`                                                                             |

Page list query supports `status`, `templateId`, `parentId`, `search`, `page`, and `pageSize` from 10/20/50/100/200. Page creation accepts bilingual metadata and `templateId`; the service establishes purpose and snapshots. Metadata update requires `expectedVersion`. The optional `seo.imageMediaId` and `openGraph.imageMediaId` IDs must identify available image, logo or Open Graph assets. Template application accepts `{ templateId, mode: "REPLACE" | "APPEND", expectedOwnerVersion }`. Section updates require both content locales, optional config, owner version, and section version. Duplication/visibility/deletion use their dedicated version DTOs; field names differ between update and lifecycle payloads.

The Blocks list accepts a design `family` and source `category` independently. The response includes all available `categories` regardless of pagination. Usage counts represent distinct readable owners. The usage endpoints accept `page` and `pageSize` and include active and hidden section counts. A default update cannot change the registered presentation preset.

For `GET /cms/pages` with `scope=features` or `scope=blogs`, the response includes `sourceTemplates` with each referenced template's `id`, `nameAr` and `nameEn`. The options use the same permission, purpose, status, search and taxonomy constraints as the matching rows. Only the template filter and pagination are omitted from the options query.

The `POST /cms/pages/features` body accepts a gallery key in `details.iconKey`. Selecting a template outside the original Feature presets requires `templates.read` and `page_builder.write` in addition to the existing Feature creation permissions. The backend assigns `FEATURE_DETAIL` and its collection parent regardless of the template's purpose. The `POST /cms/pages/blogs` body accepts the same optional listing fields, cover and taxonomy as the versioned settings update. Creation has no `expectedVersion` field. Invalid references fail the transaction.

Page and Template section creation also accept `featureDetailLayout` (`v1`, `v2` or `v3`) for manual additions to mixed Feature Detail compositions. The field is optional for existing clients.

The [Page builder contract](page-builder.md) explains snapshot ownership and composition mode. Exact payloads: [Pages](../../apps/backend-api/src/cms/pages/dto/pages.dto.ts), [Templates](../../apps/backend-api/src/cms/templates/dto/templates.dto.ts), [sections](../../apps/backend-api/src/cms/composition/dto/composition.dto.ts), [Blocks](../../apps/backend-api/src/cms/blocks/dto/blocks.dto.ts).

### Undo and redo of saved section structure

Both `POST .../:id/sections/history` routes accept [one structural change](../../apps/backend-api/src/cms/composition/dto/section-history.dto.ts) with `expectedOwnerVersion`, `sections` in the desired order and an explicit `removed` array. Each array permits up to 200 entries. The 100 KiB JSON request limit still applies.

- Supply each existing section exactly once, either as `{ id }` in `sections` or as `{ id, expectedSectionVersion }` in `removed`. Retained sections keep their content, visibility and versions. Use `removed: []` for pure restores or reorders.
- Restore a deleted section with `{ blockDefinitionId, contentAr, contentEn, config, status }`. Supply an object or `null` for config and `ACTIVE`, `DRAFT` or `ARCHIVED` for status. Template snapshots may include `isRequired`. The server validates the active Block, renderer, presentation, content, settings and references, then assigns a fresh ID. Previously deleted QR metrics and source-section links cannot be reconstructed.
- The owner version, structure, active custom-code limit and audit event commit together. Pages switch to `CUSTOM` and return `page`. Templates increment their revision and return `ownerVersion` and `ownerRevision`. Both responses include `sections` with `{ id, ordering, version }` in final order. Clients must adopt the returned identities and versions for subsequent steps. The API stores no undo stack.

Unchanged structure, unknown or duplicate IDs and omitted removals return 400. Stale versions return 409 with `COMPOSITION_CONFLICT`. Removing a Page section with QR metrics or a Template section referenced by a Page returns 409 with `SECTION_HISTORY_DEPENDENCY`. On conflict, refresh the editor before making additional structural changes.

## Popup campaigns

| Methods        | Paths                                                                                                                                  | Permission                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| GET            | `/cms/popups`, `/cms/popups/:id`                                                                                                       | `pages.read`                                                  |
| POST           | `/cms/popups/check-target-conflicts`                                                                                                   | `pages.read`                                                  |
| GET            | `/cms/popups/types`                                                                                                                    | `pages.read` to list fixed types and their defaults           |
| PUT            | `/cms/popups/types/:kind`                                                                                                              | `pages.write` with `expectedVersion` and validated `defaults` |
| POST           | `/cms/popups`, `/cms/popups/:id/duplicate`, `/cms/popups/:id/deactivate`, `/cms/popups/:id/archive`, `/cms/popups/:id/reset-dismissal` | `pages.write`                                                 |
| PATCH / DELETE | `/cms/popups/:id`                                                                                                                      | `pages.write`                                                 |
| POST           | `/cms/popups/:id/activate`                                                                                                             | `pages.publish`                                               |

Lifecycle operations carry version preconditions. Conflict checks and database constraints protect active targeting. See the [controller](../../apps/backend-api/src/cms/popups/popups.controller.ts) and [DTOs](../../apps/backend-api/src/cms/popups/dto/popups.dto.ts).

## Collections, navigation, and settings

The list at `GET /cms/pages?scope=general|features|blogs` applies scope before pagination. Editorial scopes also require the corresponding collection read permission. `POST /cms/pages/features` and `POST /cms/pages/blogs` create the Page, Template snapshots, and collection metadata together. Each requires Pages write and the corresponding collection write permission.

`GET /cms/pages/blogs/:id/settings` retrieves the record by Page ID. `PATCH /cms/pages/blogs/:id/taxonomy` saves the category, tags, and listing settings with `expectedVersion`.

### Blog article dates

| Request                               | Field              | Behavior                                                                 |
| ------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `POST /cms/pages/blogs`               | `publishedAt`      | Sets the date of a new draft.                                            |
| `PATCH /cms/pages/blogs/:id/taxonomy` | `publishedAt`      | Updates the Page and BlogPost together using `expectedVersion`.          |
| `POST /cms/pages/:id/editorial`       | `blog.publishedAt` | Saves the date with the working copy. Resubmit edited values on publish. |
| `POST /cms/pages/:id/private-preview` | `blog.publishedAt` | Applies the date to the private snapshot only.                           |

Supply an ISO 8601 timestamp strictly in the past with `Z` or a numeric offset and up to millisecond precision. For example, `2023-08-18T19:30:00+03:00` reads back as `post.publishedAt` equal to `2023-08-18T16:30:00.000Z` in Blog settings. Invalid dates, missing offsets, `null`, and present or future instants return HTTP 400 with `VALIDATION_FAILED` and a `PAST_TIMESTAMP_REQUIRED` issue at the submitted field path. The same input validation applies to standalone records under `/content/blog-posts`.

Omit the field to keep the stored date. Undated drafts receive their first publication time when published. A draft of a published article keeps its proposed change private until publication. Republish and bulk publish preserve article dates. When older records disagree, the article date takes precedence over the Page date.

Changing the date leaves visibility and scheduling unchanged. To schedule a draft, `PATCH /content/blog-posts/:id/schedule` uses the BlogPost ID and accepts a future ISO timestamp with an offset, or `null` to cancel, plus `expectedPageVersion`. It requires both `blog.publish` and `pages.publish`.

### Content collections

Collection routes below are under `/content`. Each listed collection supports `GET /<collection>`, `GET /<collection>/:id`, `POST /<collection>`, and `PATCH /<collection>/:id`, except Feature metadata, which uses Page identity and `PUT`.

| Collection                                                             | Read/write permissions |
| ---------------------------------------------------------------------- | ---------------------- |
| `feature-categories`                                                   | `features.read/write`  |
| `blog-categories`, `blog-tags`, `blog-posts`                           | `blog.read/write`      |
| `faq-categories`, `faqs`, `onboarding-categories`, `onboarding-videos` | `pages.read/write`     |
| `pricing-plans`, `pricing-modules`                                     | `pricing.read/write`   |

[Pricing plans](../../apps/backend-api/src/content/pricing/pricing.dto.ts) default to `REQUEST_QUOTE`. Publishing `FIXED` or `STARTING_FROM` requires monthly and yearly prices plus a three-letter currency code. Quote mode preserves stored prices while returning null amounts, pre-discount amounts and currency publicly. A null `quoteRequestTypeId` selects the default quote type. The `showTrialButton` flag is independent of the pricing type. It defaults to true on creation and retains its saved value on partial updates. A new quote with both trial fields omitted uses `free_trial`. Explicitly enabling a quote trial requires a managed `ctaExternalLinkKey`. Numeric plans use that key for the primary action and resolve their trial separately through `free_trial`. Setting `featuresJson.ctaContactPage` to `true` and `ctaExternalLinkKey` to `null` routes the primary action to Contact instead. Numeric plans can store `featuresJson.trialLabel` as a localized `{ ar, en }` object. Public `details` omit the label when the trial is hidden and omit both fields for quote plans. Switching between quote and numeric pricing changes the purpose of the action fields, so supply the new labels and key with the switch.

The catalog supports up to five published plans at once. Pricing PATCH bodies and DELETE query strings require the original ISO `updatedAt`. Mutations require `pricing.write`. Stale versions return 409. Use `DELETE /content/pricing-plans/:id` for permanent removal. Previous quote snapshots and delivery logs remain intact.

Module writes accept an optional gallery `iconKey`, library image `iconMediaId` and at most one of `linkPageId` or `linkUrl` (absolute HTTP or HTTPS without credentials). Removing a linked image returns `409 PRICING_IMAGE_IN_USE`. Use `GET /content/pricing-modules/:id/usage` with `pricing.read` for affected plans, CMS owners and a usage version. To confirm a linked deletion pass this `usageVersion` with `updatedAt` to `DELETE /content/pricing-modules/:id`. Missing or outdated confirmation returns 409. Refresh usage and request confirmation again.

`GET /content/pricing-comparison-rows` remains read-only for older tables. Comparison edits use the existing versioned section write for the owning page, template or block. See the [comparison schema](../../packages/shared-types-validation/src/pricing-comparison-block.ts). The public page projection omits hidden rows, removed modules and cells outside the visible published plans.

`GET /content/features` and `/content/features/:pageId` require `features.read`; `PUT /content/features/:pageId` requires `features.write`. `GET /content/faq-link-pages` requires `pages.read` and supplies related Page options. Collection status changes are validated inside the collection services; a catalogue permission's existence does not imply a separate publish endpoint.

`GET /content/feature-categories` includes `previewMedia` for each record. The editor passes the public fields and artwork of referenced categories to the preview frame so that an unsaved card can preview a category before its first publication.

`POST /content/feature-categories` and `PATCH /content/feature-categories/:id` require `features.write`. Both accept the [category fields](../../apps/backend-api/src/content/dto/feature-category.dto.ts) below. PATCH also requires the ISO `updatedAt` from the original GET response. A stale edit returns `409 FEATURE_CATEGORY_CONFLICT`. Reload the current record before resubmitting.

| Field                            | Write contract                                                                                                                                                                                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nameAr`, `nameEn`               | Required, 1–200 characters after trimming                                                                                                                                                                                                            |
| `slugAr`, `slugEn`               | Required, 1–200 characters using letters, combining marks, numbers, hyphens and underscores                                                                                                                                                          |
| `descriptionAr`, `descriptionEn` | Optional, nullable, up to 2,000 characters each                                                                                                                                                                                                      |
| `ordering`                       | Optional integer from 0 to 2,147,483,647                                                                                                                                                                                                             |
| `imageMediaId`, `iconMediaId`    | Optional active public image UUIDs. Use `IMAGE` or `OG_IMAGE` for the main image and `ICON`, `IMAGE` or `LOGO` for the icon. Omit to preserve a selection or send `null` to clear it. Invalid media return `400 FEATURE_CATEGORY_IMAGE_UNAVAILABLE`. |
| `iconKey`                        | Optional key from the [Block icon gallery](../../packages/shared-types-validation/src/block-icons.ts). Defaults to `layers` on creation.                                                                                                             |

`GET /media/:id/usages` identifies linked categories. Removing a category image or icon through single-file, bulk or folder deletion returns `409 FEATURE_CATEGORY_IMAGE_IN_USE` with the referencing categories. Replace or clear those references before deleting the file.

Page-linked Blog articles use the Page editor's write routes. Legacy BlogPost create and update routes serve standalone records.

The editorial page list accepts a `categoryId` UUID for `scope=features` or `scope=blogs`, plus a `tagId` UUID for `scope=blogs`. Filters combine with each other and with the current search and other filters before counting or paginating. Feature list rows include `feature.category`, and Blog list rows include `blogPost.category` and `blogPost.tags[].tag`. Each taxonomy reference contains its ID and bilingual names.

`POST /cms/pages/features` accepts an optional `details` object with bilingual display names and summaries, optional image and icon media IDs, CTA labels, the fallback icon key, and index visibility. The API stores it when it creates the Page and its composition. `PUT /content/features/:pageId` updates the same details. A missing display-name override resolves to the Page title in that language.

Public mega-menu children targeting a published, reachable Feature receive its validated `featureIconKey` and optional `metadata.iconMediaId`. A Feature's uploaded icon takes precedence over the fallback key. Updating Feature details invalidates the public navigation cache along with the Feature collection.

Feature Categories, Blog Categories, and Blog Tags list responses include a relation count in `_count`. `GET /content/{feature-categories|blog-categories|blog-tags}/:id/dependencies` requires the corresponding read permission and returns linked content IDs, bilingual titles, publication statuses, and Page IDs when available. Delete uses `DELETE /content/feature-categories/:id`, `DELETE /content/blog-categories/:id`, or `DELETE /content/blog-tags/:id` with the corresponding write permission. The API locks and checks the record in the deletion transaction and returns `409 TAXONOMY_IN_USE` when a Feature or Blog post references it. Successful deletions are audited.

| Methods        | Paths                                                                                     | Permissions                                                     |
| -------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| GET            | `/navigation`, `/footer`                                                                  | `navigation.read`                                               |
| GET            | `/navigation/items/:id`, `/footer/sections/:id`                                           | `navigation.read`                                               |
| POST           | `/navigation/items`, `/footer/sections`                                                   | `navigation.write`                                              |
| PATCH          | `/navigation/items/:id`, `/navigation/reorder`, `/footer/sections/:id`, `/footer/reorder` | `navigation.write`                                              |
| DELETE         | `/navigation/items/:id?expectedVersion=N`                                                 | `navigation.write`                                              |
| GET / PATCH    | `/settings/site`                                                                          | `settings.read` / `settings.write`                              |
| GET / PATCH    | `/settings/branding`                                                                      | `branding.read` / `branding.write`                              |
| GET            | `/settings/external-links`                                                                | `external_links.read`                                           |
| POST           | `/settings/external-links`                                                                | `external_links.write`                                          |
| PATCH / DELETE | `/settings/external-links/:id`                                                            | `external_links.write`; DELETE disables the managed destination |

Branding PATCH accepts an optional ISO `expectedUpdatedAt` from the most recent GET or successful update. The header editor sends it with `headerConfig`. A conflicting timestamp returns HTTP 409 and leaves the record unchanged. Refresh and reconcile pending edits before retrying. Normal branding saves omit header settings when they are managed through the shared header editor.

Navigation and footer detail/list responses include an integer `version`. Item/section PATCH requests require `expectedVersion`; stale writes return HTTP 409. Reorder bodies use `items: [{ id, ordering, expectedVersion }]` for navigation and `sections: [{ id, ordering, expectedVersion }]` for footer, with a complete dense order starting at zero. Navigation reorder must contain exactly one complete sibling set; footer reorder must contain every section. Validation, version increments, and audit writes occur in one serializable transaction. Public cache invalidation follows a successful commit.

Navigation writes validate destination references, safe direct URLs, parent existence, and tree cycles. Footer writes accept only the known structured or legacy authoring formats, validate managed references and media types, and preserve unchanged retained documents. These endpoints do not seed or migrate existing content.

Sources: [content controller](../../apps/backend-api/src/content/content.controller.ts), [navigation](../../apps/backend-api/src/navigation/navigation.controller.ts), [footer](../../apps/backend-api/src/footer/footer.controller.ts), and [settings](../../apps/backend-api/src/settings/settings.controller.ts).

## Media, requests, and external delivery

| Methods      | Paths                                                                                                  | Permissions and notes                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| GET          | `/media`, `/media/options`, `/media/folders`, `/media/:id`, `/media/:id/location`, `/media/:id/usages` | `media.read`                                                                     |
| POST         | `/media/upload`                                                                                        | `media.write`; multipart field `file` plus validated metadata                    |
| POST         | `/media/metadata`, `/media/folders`, `/media/:id/edit`                                                 | `media.write`                                                                    |
| PATCH        | `/media/bulk`, `/media/folders/:id`, `/media/:id`                                                      | `media.write`                                                                    |
| DELETE       | `/media/folders/:id`, `/media/:id`, `/media/:id/permanent`                                             | `media.write`; usages and deletion policy apply                                  |
| GET          | `/forms/request-types`, `/forms/submissions`, `/forms/submissions/:id`                                 | `forms.read`                                                                     |
| GET          | `/forms/submissions/export.csv`                                                                        | `forms.read` and `forms.export`, plus `quotes.read` to include quotes            |
| POST / PATCH | `/forms/request-types` / `/forms/request-types/:id`                                                    | `forms.types.write`                                                              |
| PATCH        | `/forms/submissions/:id/status`                                                                        | `forms.write`                                                                    |
| GET          | `/forms/quotes`, `/forms/quotes/:id`                                                                   | `quotes.read`                                                                    |
| PATCH        | `/forms/quotes/:id/status`                                                                             | `quotes.write` with `{ stage, version }`                                         |
| POST         | `/forms/popup-leads/search`                                                                            | `popup_leads.read` with search filters in request body                           |
| GET          | `/forms/popup-leads/:id`                                                                               | `popup_leads.read`                                                               |
| PATCH        | `/forms/popup-leads/:id/status`                                                                        | `popup_leads.write` and current version                                          |
| GET          | `/odoo/settings`, `/odoo/sync-logs`, `/odoo/sync-logs/:id`                                             | `odoo.read`                                                                      |
| PATCH        | `/odoo/settings`                                                                                       | `odoo.read` and `odoo.configure`                                                 |
| GET          | `/odoo/campaigns`                                                                                      | `odoo.read` and `odoo.configure`                                                 |
| POST         | `/odoo/connection/trial`                                                                               | `odoo.read`, `odoo.connection.test` and `odoo.activate`                          |
| POST         | `/odoo/sync-logs/:id/verify`                                                                           | `odoo.read` and `odoo.connection.test`                                           |
| POST         | `/odoo/simulate`                                                                                       | `odoo.read` and `odoo.configure`                                                 |
| POST         | `/odoo/sync-logs/:id/retry`                                                                            | `odoo.read` and `odoo.retry`                                                     |
| GET          | `/odoo/connection`                                                                                     | `odoo.read`                                                                      |
| PATCH        | `/odoo/connection`                                                                                     | `odoo.read` and `odoo.credentials.manage`                                        |
| POST         | `/odoo/connection/test`                                                                                | `odoo.read` and `odoo.connection.test`, plus `odoo.credentials.manage` for login |
| POST         | `/odoo/connection/refresh`                                                                             | `odoo.read`, `odoo.connection.test` and `odoo.credentials.manage`                |
| POST         | `/odoo/connection/activation`                                                                          | `odoo.read` and `odoo.activate`                                                  |
| GET / PATCH  | `/system/email/provider`                                                                               | `system.read`, `system.write` and `system.email.configure`                       |
| POST         | `/system/email/test`                                                                                   | `system.email.test`                                                              |

The [quote list](../../apps/backend-api/src/forms/quotes.controller.ts) supports `page`, `pageSize`, `search`, `plan`, `stage`, `sort` and `order`. Submit the returned `quoteVersion` as `version` when changing stage. Stale or invalid [transitions](../../packages/shared-types-validation/src/quote-stages.ts) return 409.

### Contact request types and CSV

Create a [request type](../../apps/backend-api/src/forms/dto/forms.dto.ts) with `key`, `labelAr`, `labelEn` and optional integer `ordering` (0 to 2147483647, default 0). Trimmed labels require 1 to 160 characters. New and changed keys use 1 to 80 lowercase letters, digits, hyphens or underscores and start with a letter or digit. Existing keys can be retained. PATCH accepts the same fields plus optional `isActive` and the last known ISO `updatedAt` from the list. The editor sends this timestamp on edits and activation changes. Older callers can omit it and lose detection of earlier changes. Omitted ordering is preserved.

Writes and their audit entries share a transaction. Refresh after a 409 for a stale edit, duplicate key, protected pricing type or linked quote plans. Unknown IDs return 404.

The inbox excludes pricing quotes. CSV export includes service requests and, with `quotes.read`, quotes. It excludes Odoo fixtures and runs independently of inbox filters. The client requests UTF-8 CSV only on confirmation. JSON errors use the normal API error path.

### Odoo API

Admin navigation uses `/forms/odoo` and `/forms/odoo/settings`. API paths retain the `/odoo` prefix under `/api/v1`. Reads bypass caching. Cookie-authenticated writes check the trusted Admin origin. Successful writes record audit events. See the [routing schema](../../packages/shared-types-validation/src/odoo.ts) and [connection schema](../../packages/shared-types-validation/src/provider-profile.ts).

**Routing and logs**

- Settings expose `mode` (`DISABLED`, `SIMULATION` or `LIVE`) and report live activation separately. PATCH takes `version`, `enabled`, unique `routes` and `mapping`. Use `phoneField` (`phone` or `mobile`) and booleans `includeCity`, `includeCompany` and `includeCountry`. The `enabled` flag is for simulation and requires a route. Live mode requires a fresh `proof` for policy changes.
- Optional policy fields include `dedupeMinutes` (0–60), `repeatHours` (0–168), `maxAttempts` (1–10), `backoffMs` (1–300000) and `popupCampaignIds` (up to 100 unique contact campaign IDs). Null retry settings restore server defaults. An empty campaign list permits all contact campaigns only when the `popup_lead` route is selected.
- Simulation accepts an empty request only in active simulation mode. The API creates a server-owned fixture on the first route and returns `logId` and `queued`.
- Log queries support `status`, `page` (default 1) and `pageSize` (1–100, default 20). Results include `items`, pagination and unfiltered status `counts`. The safe log projection includes `version`, `simulation`, `live`, `needsReview` and `canRetry`. Customer details and payload snapshots stay private.
- Retry accepts the current log `version` and returns `queued`. Refresh after a 409. Eligibility depends on the route, active mode, matching live binding where applicable and a known failure without an external ID or outstanding lease.

**Connection**

All connection mutations take the current profile `version` and `proof` with the staff account password and a second-factor `code` when enrolled. The profile version is independent of the routing version. A stale change returns 409. The [controller](../../apps/backend-api/src/odoo/connection.controller.ts) returns the updated status and check results. Only credential managers receive approved origins and saved connection identifiers. Passwords, app keys and tokens are write-only.

- PATCH accepts `connection` with an approved `origin` and `database`. Supply a complete login group (`login`, `accountPassword`, `appKey`), a token pair (`accessToken`, `refreshToken`) or both when creating a profile. The flags `removeLogin` and `removeTokens` clear groups. Use `connection: null` to remove the profile. Changes invalidate prior checks.
- Test verifies the current identity and CRM field set. Optional `login: true` first requests tokens using the saved login. Refresh claims the saved token pair for renewal and checks the result. Both actions require paused delivery and may contact the approved provider. Neither creates a lead.
- A new HTTPS destination outside the static list additionally requires server opt-in and `odoo.activate`. Changes to destination or database require complete credentials.
- Trial takes profile `version`, `proof` and a UUIDv4 `requestId`. It requires a paused, recently checked live profile. The request ID is scoped to the operator and replays the original receipt. No customer fields are accepted.
- Verify takes log `version` and `proof`. An eligible record must belong to the same connection. It may renew credentials and read leads but never creates a lead. Both endpoints return a safe log projection with `verifiedAt`, `canVerify`, source IDs, `test`, `repeatCount` and `lastRepeatAt`.
- Activation takes `active`. Enabling requires a live runtime, an approved profile with tokens, no renewal in progress, simulation disabled, a route and a `READY` check within 15 minutes covering the mapped fields. Pausing invalidates the prior check.

**Email provider**

The [SMTP contract](system-security-mail.md#configure-a-provider) uses its own version and top-level staff proof fields. A test requires `providerVersion`, `policyVersion` and `language`. The server derives the recipient from the verified staff account.

See [Media](media.md) and [Integrations and jobs](integrations-and-jobs.md) for domain limits. Source controllers include [media](../../apps/backend-api/src/media/media.controller.ts), [forms](../../apps/backend-api/src/forms/forms.controller.ts), [popup leads](../../apps/backend-api/src/popup-leads/admin-popup-leads.controller.ts) and [Odoo](../../apps/backend-api/src/odoo/odoo.controller.ts).

## Administration

See [System operations](system-operations.md) for `/system` checks, jobs, logs, upload rules and backup reporting. See [staff security and email](system-security-mail.md) for session and delivery actions and [General settings](general-settings.md) for site-wide changes. [Administration](administration.md) documents the expanded permissions, dependencies and grant limits.

| Methods        | Paths                                                                                               | Permission                                  |
| -------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| GET            | `/staff`, `/staff/role-options`, `/staff/:id`                                                       | `staff.read`                                |
| POST           | `/staff`                                                                                            | `staff.write`                               |
| POST           | `/staff/:id/purge`                                                                                  | `staff.read`, `staff.write`, `staff.delete` |
| PATCH          | `/staff/:id`, `/staff/:id/enable`, `/staff/:id/disable`, `/staff/:id/archive`, `/staff/:id/restore` | `staff.write`                               |
| GET            | `/permissions/catalog`, `/roles`, `/roles/:id`                                                      | `roles.read`                                |
| POST           | `/roles`, `/roles/:id/delete-preview`                                                               | `roles.write`                               |
| PATCH / DELETE | `/roles/:id`                                                                                        | `roles.write`; DELETE has a validated body  |
| GET            | `/audit-logs`, `/audit-logs/:id`                                                                    | `audit.read`                                |

Staff/Role mutations require optimistic versions and pass grant policy beyond the permission decorator. Audit list filters include `actorId`, `action`, `entityType`, `entityId`, ISO `from`/`to`, `page`, and `pageSize` from 10/20/50/100. See [Admin dashboard](admin-dashboard.md), [staff controller](../../apps/backend-api/src/staff/staff.controller.ts), [Role controller](../../apps/backend-api/src/roles/roles.controller.ts), and [audit controller](../../apps/backend-api/src/audit/audit.controller.ts).
