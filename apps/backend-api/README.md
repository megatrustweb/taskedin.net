# Backend API

`@taskedin/backend-api` is the NestJS REST service. It owns authentication, authorization, validated authoring, public projections, audit, media, service-request persistence, and Odoo queue production. Controllers are mounted beneath `/api/v1`.

The [General settings contract](../../docs/technical/general-settings.md) defines versioned site, branding and destination writes and their allowlisted public projections.

## Request lifecycle

```mermaid
flowchart TD
    HTTP[Incoming request] --> Limit[Throttle]
    Limit --> Access{Public handler?}
    Access -->|Yes| Input[Validate DTO and request shape]
    Access -->|No| Staff[Session and permission guards]
    Staff --> Input
    Input --> Domain[Domain policy and current state]
    Domain --> Read[Return safe projection]
    Domain --> Write[Commit changes and required audit]
    Write --> Effects[Invalidate or enqueue where applicable]
    Effects --> Result[Return operation result]
```

Trace the [bootstrap](src/main.ts), then the [global guards and interceptors](src/app.module.ts). For a rejected mutation, match the status and safe error code to [the API reference](../../docs/technical/api-reference.md#authentication-validation-and-errors). Consult [the operations dashboard](../../docs/technical/system-operations.md) for request-level evidence.

## Source map

| Path                                                          | Responsibility                                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/main.ts`                                                 | HTTP bootstrap, prefix, validation, CORS, Helmet, errors, local media, and optional local OpenAPI |
| `src/app.module.ts`                                           | Domain modules, global auth/permission/throttle guards, and timing interceptor                    |
| `src/config`, `src/common`                                    | Environment validation, shared request policies, security state, cache, and errors                |
| `src/auth`, `src/staff`, `src/roles`, `src/audit`             | Staff/session lifecycle and administration                                                        |
| `src/cms`                                                     | Pages, Templates, Blocks, compositions, and campaigns                                             |
| `src/content`, `src/navigation`, `src/footer`, `src/settings` | Collections and site configuration                                                                |
| `src/content/pricing`                                         | Versioned plans and modules, image validation, usage checks and read-only legacy comparison rows  |
| `src/public`, `src/app-download`, `src/popup-leads`           | Deliberate public read/submission boundaries                                                      |
| `src/media`, `src/forms`, `src/odoo`                          | Storage, service requests, CRM routing, encrypted provider settings and queued delivery           |
| `src/operations/cms-content-sync`                             | Direct database/storage content-transfer CLI                                                      |

Popup campaigns support overlapping targets. The [public projection](../../docs/technical/public-website.md#popup-scheduling) selects eligible campaigns independently, while [staff APIs](../../docs/technical/api-reference.md) validate campaign and type-default writes.

See [CMS deletion and archival](../../docs/technical/cms-deletions.md) for permission checks, previews and atomic confirmation. Page updates also validate both media references and preserve previous Arabic paths.

## Interfaces and commands

The public Blog detail request can include [related article cards](src/public/related-articles.ts) with `relatedLimit=3`. See the [API reference](../../docs/technical/api-reference.md) for query validation, visibility and projection.

The [Blog publication date policy](src/content/blog-publication-date.ts) accepts an optional past instant on creation or edit. The Page and BlogPost share the date used for article listings and SEO. An undated draft receives the actual publication time when first published. [Publication actions](src/cms/pages/page-status.ts) preserve an existing article date. Future releases use the separate [schedule service](src/content/blog-publication-schedule.service.ts). See [Blog article dates](../../docs/technical/api-reference.md#blog-article-dates) for payloads and errors.

The System API connects [operational checks and media limits](../../docs/technical/system-operations.md) with [security, sessions and delivery](../../docs/technical/system-security-mail.md). Review [permission dependencies](../../docs/technical/administration.md) and [General settings](../../docs/technical/general-settings.md) before changing shared settings or staff routes.

The API consumes `@taskedin/database/client`, shared validation, page-builder policies, media storage, Redis, and mail configuration. The worker consumes persisted jobs separately. Do not place public rendering or browser state into backend domain services.

[Contact](src/public/submit-contact.ts), Pricing and opt-in popup leads share [duplicate detection](src/public/intake-repeats.ts). Matching submissions reuse the first receipt within their configured window. The transaction stores a sync log for eligible work. Only eligible new requests enter [Odoo delivery](../../docs/technical/integrations-and-jobs.md#odoo-delivery). [Staff endpoints](src/odoo/odoo.controller.ts) expose routing, simulation, limited log summaries and guarded retries. [Verification](src/odoo/verification.ts) provides a paused, server-generated trial and a separate read-only reconciliation action. The [connection API](src/odoo/connection.controller.ts) separates write-only credential replacement, verification, token renewal and activation. Each change requires a trusted origin, a specific permission, the current version and step-up verification. The [mail API](src/system-mail/email.controller.ts) uses the same protections for SMTP configuration and sends tests only to the signed-in administrator.

Article edits use the existing versioned section endpoints. Each `blog_post_content` locale accepts an opening HTML segment followed by up to 20 figures. Each figure references an active Media Library image and may include alt text, a caption and the next HTML segment. The validator sanitizes each segment and enforces a combined 100,000-character HTML limit per locale. The [default Express body limit](https://docs.nestjs.com/faq/raw-body) separately bounds the complete JSON request, including both languages, to 100 KiB. Invalid references return a field path before persistence. Existing HTML-only articles remain valid.

The preview endpoint requires `pages.read`. A `BLOG_POST` preview additionally requires `blog.read` before loading linked metadata, cover and inline images. The public collection retains its own publication and route visibility checks.

[Pricing](src/public/public-pricing.ts) serves Home and Pricing from the same published catalogue. Plans default to `REQUEST_QUOTE`. Only `FIXED` and `STARTING_FROM` expose amounts and currency. [Quote submissions](src/public/submit-pricing-quote.ts) share the public service-request endpoint. Staff review them through [Forms quotes](src/forms/quotes.controller.ts).

```sh
corepack pnpm --filter @taskedin/backend-api dev
corepack pnpm --filter @taskedin/backend-api start
corepack pnpm --filter @taskedin/backend-api build
corepack pnpm --filter @taskedin/backend-api lint
corepack pnpm --filter @taskedin/backend-api typecheck
corepack pnpm --filter @taskedin/backend-api test
```

Run from the root. Development loads the root `.env`, restores missing development seed media, and starts a `tsx` watcher. Start uses `tsx src/main.ts` and expects configuration already present. Build checks types with `--noEmit`; it does not produce a JavaScript distribution.

Liveness is `GET /api/v1/health`; readiness is `GET /api/v1/health/ready`. Swagger is development/test opt-in at `/api/v1/docs` and cannot be enabled in deployed environments.

Read [API reference](../../docs/technical/api-reference.md), [security](../../docs/technical/security.md), [configuration](../../docs/technical/configuration.md), [database](../../docs/technical/database.md), and [guarded content synchronization](../../docs/technical/content-synchronization.md).
