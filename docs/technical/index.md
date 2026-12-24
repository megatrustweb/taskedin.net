# Developer documentation

**Release 1.1.0** · [What's new](whats-new.md) · [Upgrade checklist](upgrade-1.1.md) · [One-time content and role transfer](content-release.md)

[Project home](../../README.md) · [Run locally](local-development.md) · [Configure an environment](configuration.md) · [Production handover](production.md)

Choose a path by the work you need to do. The application guides name the source files and package commands. The domain references below explain the behavior that crosses application boundaries.

## Application guides

| Workspace | Start here                                                         | Follow the request                                                                                                              |
| --------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Website   | [Renderer and route flow](../../apps/public-website/README.md)     | [Public API](api-reference.md#public-read-and-submission-api) → [SEO, metadata and forms](public-website.md)                    |
| Dashboard | [Editing and preview](../../apps/admin-dashboard/README.md)        | [Permissions](administration.md) → [CMS writes](api-reference.md#pages-blocks-and-templates)                                    |
| API       | [Guards and services](../../apps/backend-api/README.md)            | [Access checks](security.md) → [Database transactions](database.md)                                                             |
| Worker    | [CRM delivery and retries](../../apps/background-worker/README.md) | [Queue recovery](integrations-and-jobs.md#queue-and-recovery) → [CRM field mapping](../../packages/integrations/odoo/README.md) |

The [architecture map](architecture.md) links to each shared package. Read the package contract before changing a schema, storage adapter or renderer used by more than one application.

## Delivery guides

| Goal                     | Procedure                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prepare a candidate      | [Versioning](versioning.md) · [Verification](testing.md)                                                                                          |
| Review the release       | [Company workflow](release-workflow.md) · [Operational reference](operations.md)                                                                  |
| Deploy a company release | [Production handover](production.md) · [Runtime commands](production-runtime.md)                                                                  |
| Investigate an incident  | [Routing and storage](production.md#gateway-routing) · [System logs](system-operations.md) · [Recovery decision](production.md#recovery-decision) |

## Domain reference

| Topic                                                     | Start here                                                            |
| --------------------------------------------------------- | --------------------------------------------------------------------- |
| Runtime responsibilities, dependencies, and request flows | [Architecture](architecture.md)                                       |
| First checkout and daily development                      | [Local development](local-development.md)                             |
| Environment variables and configuration ownership         | [Configuration](configuration.md)                                     |
| Public routes, localization, rendering, SEO, and themes   | [Public website](public-website.md)                                   |
| Staff workflows and permissions                           | [Admin dashboard](admin-dashboard.md)                                 |
| Staff, access, role presets and audit history             | [Administration](administration.md)                                   |
| Branding, site controls, links, SEO and tracking          | [General settings](general-settings.md)                               |
| Sign-in rules, sessions, MFA and SMTP providers           | [Staff security and email](system-security-mail.md)                   |
| Availability, jobs, logs, uploads and backup evidence     | [System operations](system-operations.md)                             |
| Page, Block, Template, and section contracts              | [Page builder](page-builder.md) · [Feature Detail](feature-detail.md) |
| Page and taxonomy deletion, Template and Block archival   | [CMS deletion and archival](cms-deletions.md)                         |
| HTTP endpoints, validation, and errors                    | [API reference](api-reference.md)                                     |
| Authentication and security boundaries                    | [Security](security.md)                                               |
| Data model, migrations, and local starter content         | [Database](database.md)                                               |
| Uploads, Media Library, and storage adapters              | [Media](media.md) · [Third-party notices](third-party-notices.md)     |
| Service requests, popups, Odoo, and queues                | [Integrations and jobs](integrations-and-jobs.md)                     |
| Odoo credentials, checks, routing, activation and retry   | [Odoo in Forms](admin-dashboard.md#odoo-in-forms)                     |
| Guarded CMS content transfer                              | [Content synchronization](content-synchronization.md)                 |
| Tests, accessibility, performance, and quality checks     | [Testing](testing.md)                                                 |
| Health, backups, restoration, and troubleshooting         | [Operations](operations.md)                                           |
| Request durations, correlation IDs, and log analysis      | [Gateway performance logging](performance-observability.md)           |
| Source review, release checks and delivery                | [Release workflow](release-workflow.md)                               |

The repository [README](../../README.md) provides the shortest setup path. Application and package READMEs describe their entry points. Runtime schemas, controller DTOs, Prisma migrations, and package scripts remain the executable contracts; update these documents when those interfaces change.
