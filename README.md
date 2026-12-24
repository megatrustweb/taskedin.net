# Taskedin CMS

**Public v1.1.0** · **Admin v1.1.0** · **API v1.1.0**

[Run locally](docs/technical/local-development.md) · [Developer guides](docs/technical/index.md) · [Environment settings](docs/technical/configuration.md) · [Production handover](docs/technical/production.md)

Taskedin CMS publishes the Arabic and English marketing site. Staff manage pages, articles, product features, pricing, forms, media and search metadata in a separate dashboard. Visitors can request a quote or contact the team. Trial, subscription, technical support and app downloads use managed destinations. The product application, public accounts and payments live outside this workspace.

## What's new in 1.1.0

Editors can save private working copies, review section order and publish a complete composition. Pricing, localized artwork, contact channels and site navigation have new controls. Permissions now distinguish connection checks, credential management and provider activation.

[Version history](docs/technical/versioning.md#source-snapshots) · [Release notes](docs/technical/whats-new.md) · [Upgrade checklist](docs/technical/upgrade-1.1.md) · [One-time content and role transfer](docs/technical/content-release.md)

The 1.1.0 content replacement uses a separate private delivery. Review the package and its target before applying it. Routine software deployments preserve editorial data.

## How a change reaches a visitor

```mermaid
flowchart LR
    Editor[Staff] --> Admin[Admin dashboard]
    Admin -->|Edit and publish| API[Backend API]
    API -->|Records and audit| DB[(PostgreSQL)]
    API -->|Files| Storage[(Media storage)]
    Visitor[Visitor] --> Public[Public website]
    Public -->|Published pages| API
    Visitor -->|Contact or quote| API
    API -->|Rate limits and queues| Redis[(Redis)]
    Redis -->|Versioned references| Worker[Background worker]
    Worker -. Approved live delivery .-> CRM[Odoo]
```

| Application                                           | Entry point for developers                                              | Local service                                          |
| ----------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| [Public website](apps/public-website/README.md)       | Next.js server rendering, locale routes, SEO and interactive sections   | [Home](http://localhost:3000/)                         |
| [Admin dashboard](apps/admin-dashboard/README.md)     | Next.js editors, preview, staff access and operational views            | [Staff sign-in](http://localhost:3001/login)           |
| [Backend API](apps/backend-api/README.md)             | NestJS controllers, permissions, PostgreSQL, media and form submissions | [Readiness](http://localhost:4000/api/v1/health/ready) |
| [Background worker](apps/background-worker/README.md) | Queue dispatch, delivery checks, retry leases and CRM recovery          | No HTTP listener                                       |

The worker ships with the API. The CMS stores submissions independently of external delivery. Local simulation and live Odoo delivery have separate [runtime and approval requirements](docs/technical/integrations-and-jobs.md). Both default to off.

## First local run

Use Node.js `>=22.19 <23` (release build 22.23.2), Corepack, pnpm 10.13.1 and Docker Compose v2. Run these commands at the workspace root in a **new development checkout**.

1. Run `corepack pnpm install --frozen-lockfile`. Copy [`.env.example`](.env.example) to a private `.env` without overwriting any existing file.
2. Follow [first checkout](docs/technical/local-development.md#first-checkout) to set fresh authentication secrets, choose a storage adapter and create a local staff login. Confirm the database is dedicated to development.
3. Start the dependencies. Wait for PostgreSQL and Redis to be healthy before migrating. If using MinIO, prepare the bucket before seeding. Initialize **only a new disposable database**.

```sh
corepack pnpm local:docker:up
corepack pnpm prisma:validate
corepack pnpm prisma:generate
corepack pnpm prisma:migrate:deploy
corepack pnpm db:seed
corepack pnpm local:media:restore
corepack pnpm dev
```

Open the readiness link above, then Home and staff sign-in. Check a Media Library image in both applications. For an existing environment, use the [migration guide](docs/technical/database.md#deployment-workflow) and preserve its content and uploads.

## Where to work

| Task                                            | Read first                                                                                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Add a section or change a template              | [Page builder](docs/technical/page-builder.md) · [Shared contracts](docs/technical/architecture.md)                                     |
| Connect a domain or troubleshoot missing images | [Core settings](docs/technical/general-settings.md) · [Gateway checks](docs/technical/production.md#gateway-routing)                    |
| Review access, email or MFA                     | [Administration](docs/technical/administration.md) · [Staff security and email](docs/technical/system-security-mail.md)                 |
| Trace a submission or debug an API call         | [API reference](docs/technical/api-reference.md) · [Delivery and retries](docs/technical/integrations-and-jobs.md)                      |
| Prepare a release                               | [Versioning](docs/technical/versioning.md) · [Tests](docs/technical/testing.md) · [Release process](docs/technical/release-workflow.md) |

## Delivery

The company maintains release source on `main`. Run the [release checks](docs/technical/release-workflow.md) locally and record the results for review. IT deploys an accepted revision using the [production runbook](docs/technical/production.md). Publishing source leaves traffic, CMS data and media unchanged.

Use `corepack pnpm local:qa` for the main source checks. Run the browser and accessibility suites against isolated fixtures and collect the separate [performance evidence](docs/technical/testing.md#performance) before release.

This is proprietary source. Keep credentials, environment files, runtime media, backups, logs and operational exports outside Git.
