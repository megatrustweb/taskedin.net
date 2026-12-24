# Architecture

The workspace separates content authoring, public rendering, persistence, and external delivery. PostgreSQL stores CMS and operational records. Redis supplies BullMQ and shared security state. Media bytes live in a local volume or an S3-compatible store, with metadata and references in PostgreSQL.

| Workspace                                                               | Runtime responsibility                                                           | Primary interfaces                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [Public website](../../apps/public-website/README.md)                   | Next.js server-rendered marketing pages with small interactive components        | Public read APIs, same-origin form endpoints, Media URLs |
| [Admin dashboard](../../apps/admin-dashboard/README.md)                 | Next.js staff application for content, composition, settings, and administration | Authenticated REST API and live preview                  |
| [Backend API](../../apps/backend-api/README.md)                         | NestJS validation, authorization, domain mutations, read models, and audit       | `/api/v1`, Prisma, storage, queue producer               |
| [Background worker](../../apps/background-worker/README.md)             | Dispatch eligible CRM requests on separate simulation and live queues            | Versioned Redis jobs, PostgreSQL sync logs               |
| [Database](../../packages/database/README.md)                           | Schema, generated Prisma client, migrations, and development seed                | `@taskedin/database/client`                              |
| [Validation](../../packages/shared-types-validation/README.md)          | Shared allowlisted schemas, types, permission catalogue, and public contracts    | Zod schemas and focused runtime exports                  |
| [Page builder engine](../../packages/cms-page-builder-engine/README.md) | Routing utilities, content checks, policy rich text, isolated Custom Code policy | Framework-independent functions                          |
| [Media](../../packages/media/README.md)                                 | Local and S3-compatible object storage                                           | `MediaStorage.put/read/delete`                           |
| [Odoo adapter](../../packages/integrations/odoo/README.md)              | CRM lead mapping, injected REST transport and in-memory simulation               | `createSimulatedOdooService`, `OdooSyncService`          |

```mermaid
flowchart LR
    Visitor[Visitor] --> Edge[HTTPS gateway]
    Staff[Staff browser] --> Edge
    Edge --> Public[Public Next.js]
    Edge --> Admin[Admin Next.js]
    Edge --> API[NestJS API]
    Public -->|Server-side reads| API
    Admin -->|Same-origin /api/v1| API
    API --> DB[(PostgreSQL)]
    API --> Media[(Media storage)]
    API --> Redis[(Redis)]
    Redis -->|Delivery references| Worker[BullMQ worker]
    Worker --> DB
    Worker --> Simulator[Local CRM simulator]
    Worker -. Active binding .-> Odoo[Approved Odoo origin]
    API -. Connection checks .-> Odoo
    API -. Delivery policy .-> SMTP[SMTP provider or capture]
```

### Shared contracts

```mermaid
flowchart TD
    Validation[Validation and shared types] --> Admin[Admin dashboard]
    Validation --> API[Backend API]
    Validation --> Public[Public renderer]
    Validation --> Worker[Background worker]
    Engine[Page builder engine] --> Public
    Engine --> API
    Database[Prisma client] --> API
    Database --> Worker
    Media[Storage adapters] --> API
    CRM[Odoo CRM adapter] --> Worker
```

Arrows show the applications consuming each package. A change to [a shared schema](../../packages/shared-types-validation/README.md) can affect saved records, form controls, API responses and presentation. Check each consumer and apply the corresponding [version changes](versioning.md). Keep secret-bearing storage and database clients in server processes.

## Public request flow

Before the React request, the public proxy performs one uncached lightweight
route-resolution call. It does not fetch the complete page to probe its existence.
Published Home and ancestor/segment predicates are shared with the page reader.
Confirmed missing paths preserve the existing 404 rewrite; an upstream outage
falls through to normal page error handling rather than becoming a false 404.
The proxy overwrites language, nonce and original-path context and removes a
client-supplied not-found marker.

1. The public proxy establishes a document security policy and resolves the language from the request path. CMS redirects are checked before page rendering.
2. Server Components request bootstrap configuration and the published page by path. `Page.purpose` determines behavior; a Template key does not determine routing.
3. The API selects public fields, active sections, route-reachable published content, validated presentation settings, and referenced media. It does not expose staff-only persistence objects as the public API.
4. The renderer selects code-registered widget implementations, builds localized metadata, and renders the shared shell and composition. Collection data is requested according to the section requirements.
5. Small client components enhance navigation, search, carousels, FAQ answers, appearance preferences, analytics, and forms. The initial page content remains server-rendered.

Browser requests use `/api/v1` and `/uploads` on the current public or Admin origin. During direct Next.js development, server-only rewrites forward these paths to the API and storage services. Server Components use `API_INTERNAL_BASE_URL`. This prevents a browser on another LAN device from receiving a localhost backend URL.

## Authoring flow

The Admin authenticates with a staff session. Controllers validate request DTOs, global guards verify current account status and effective permissions, and domain services enforce composition, grant, and publication rules. Versioned mutations use optimistic preconditions. Audit entries record meaningful changes. Public configuration mutations invalidate the relevant API bootstrap cache.

Templates and Blocks are authoring inputs. A Page owns copied section content and configuration after application; it has no live content inheritance from either source. See [Page builder](page-builder.md).

## Service request flow

Contact and Pricing requests pass validation, rate limits and optional CAPTCHA. The API commits the `FormSubmission` and `OdooSyncLog` together. The log captures eligibility, route, field mapping and either a simulation marker or the active provider binding. The worker recovers due jobs, claims a version before reading customer data and commits each result with both statuses and an audit event. Simulation and live delivery use separate queues. A `SIM-` receipt confirms only a local exercise.

The API stores encrypted SMTP and Odoo configurations in versioned [provider profiles](database.md#integration-profiles). The API owns SMTP delivery and Odoo connection checks. The worker retrieves only the Odoo configuration for the active binding and handles automatic token renewal. [Runtime settings](configuration.md#odoo) and staff activation gate external CRM delivery. Both staging and production remain disabled.

Popup lead submissions use a separate record and Admin workflow. They do not enter the Odoo worker. See [Integrations and jobs](integrations-and-jobs.md).

## Runtime and cache boundaries

The internal warm-up manifest selects at most twelve canonical published paths by
Page purpose and locale, including the configured default language. Its transport
labels map FEATURES/BLOGS/BLOG_DETAIL to FEATURES_INDEX/BLOG_INDEX/BLOG_POST.
After durable healthy activation, the restricted controller warms these paths
outside the rollback and backup guards. A degraded warm-up does not roll back a
healthy release. This warms public data only: HTML and request nonces remain dynamic.

The current public API cache is process-local, bounded to 100 entries by default, coalesces in-flight reads, and uses a 60-second default TTL. Next.js content fetches use `no-store` in development and a 60-second revalidation interval outside development. Mutations can invalidate API state before the Next.js cached response expires. A multi-replica API requires a shared invalidation strategy before scaling; the existing provider documents a single-process contract.

Production public fetches carry dependency tags for bootstrap, routes, shell,
media, popups, canonical paths, and collections. Page responses embed bootstrap,
so they carry its shell/route dependencies too. Blog filters and pagination share
the blog collection tag. Path hashes bound tag length; full URLs remain fetch
cache keys. Page IDs accompany events for mapping, while page fetches are reached
through their canonical path tags. Preview, custom code, app-download tracking,
forms, sessions, and route probes remain outside this data cache. Installed Next
caches successful HTTP 200 fetches; upstream error statuses are not cached.

When enabled, a guarded CMS transport interceptor captures minimal route metadata
before mutation and derives old/new paths and collection owners after the domain
transaction and audit finish. It excludes Template/Block defaults, staff/auth,
form submissions, folder metadata, and popup conflict checks. There is no separate
redirect-write controller; page routing changes cover generated route changes.
It invalidates the API bootstrap cache, then attempts a signed 1500ms callback.
Delivery failure preserves mutation success and logs only a code, event ID and scope.
Direct database/CLI mutations and failed callbacks rely on TTL expiry; no durable
delivery queue or read-your-writes guarantee for already-started requests exists.

The internal Next callback validates a bounded strict event and HMAC timestamp,
expires scoped tags immediately, then owns bounded warming through `after()`.
Global invalidation requires an explicit default-language, route-set-overflow, or
mapping-failed reason and warms only the core manifest. HTML/nonces are never
cached. The feature defaults off independently of tags, TTL, and deploy warm-up.

The API and worker build scripts type-check TypeScript; their runtime uses `tsx`. Next.js applications generate production bundles. Container delivery builds separate runtime targets and a migration/tool target. Deployment changes application images and applies reviewed migrations while preserving database and media volumes.

The self-hosted staging topology keeps database, Redis, and mail capture private. Public, Admin, and API listeners bind to loopback for gateway access. See [Operations](operations.md) for storage and recovery boundaries and [Release workflow](release-workflow.md) for the deployment trust model.
