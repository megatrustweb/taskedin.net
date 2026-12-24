# Local development

[Developer guides](index.md) · [Configuration](configuration.md) · [Testing](testing.md)

```mermaid
flowchart LR
    Clone[New checkout] --> Config[Private local settings]
    Config --> Services[PostgreSQL and Redis]
    Services --> Schema[Apply migrations]
    Schema --> Fresh{New database?}
    Fresh -->|Yes| Seed[Seed local content]
    Fresh -->|No| Check[Verify existing data]
    Seed --> Run[Run applications]
    Check --> Run
```

## Requirements

- Node.js `>=22.19 <23` as required by the workspace and Lighthouse. Use 22.23.2 to match the release container build. See [`.nvmrc`](../../.nvmrc).
- Corepack and pnpm `10.13.1`, as pinned by `packageManager`.
- Docker Engine with Compose v2; Docker Desktop is suitable on Windows.
- Git. CMS content archives also require a working `tar` executable.

Run commands from the repository root unless a command specifies a package. Keep environment files, uploaded content, reports, and generated clients out of version control.

## First checkout

```sh
corepack pnpm install --frozen-lockfile
```

Copy [`.env.example`](../../.env.example) to a local `.env` when one does not exist. Use `cp -n .env.example .env` on Unix or the following PowerShell equivalent.

```powershell
if (-not (Test-Path -LiteralPath .env)) {
  Copy-Item -LiteralPath .env.example -Destination .env
}
```

Before starting the applications, check these values in the private file.

| Setting                                                  | First-run choice                                                                                                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `APP_ENV` and `NODE_ENV`                                 | Use `development` for both.                                                                                                  |
| `DATABASE_URL`, `REDIS_URL` and `QUEUE_PREFIX`           | Point to dedicated local services. Check the shell as well, since exported values can override the file.                     |
| `JWT_SECRET` and `PASSWORD_RESET_TOKEN_SECRET`           | Generate independent random values, each at least 32 characters. Replace both placeholders.                                  |
| `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` | Supply a local test identity and a strong password before the first seed. If either is empty, the seed skips staff creation. |
| `STORAGE_PROVIDER` and `MEDIA_PROXY_TARGET`              | Use `local` and `http://localhost:4000/uploads` for the simplest initial setup, or prepare MinIO as described below.         |

### Choose media storage

**Local files.** Set the following overrides in the root `.env` before seeding. The API serves uploads on its own `/uploads/` path. Leave any existing object-store data intact.

```dotenv
STORAGE_PROVIDER=local
MEDIA_LOCAL_UPLOAD_DIR=uploads
MEDIA_LOCAL_PUBLIC_PREFIX=/uploads
MEDIA_PROXY_TARGET=http://localhost:4000/uploads
```

**MinIO.** To exercise the S3 adapter, keep the S3 values in the example aligned with [local Compose](../../infrastructure/docker/docker-compose.yml). After starting the dependencies and **before running the seed**, create the configured development bucket in the [local console](http://localhost:9001/). Give the development uploader access and allow the local proxy to read the intended public assets. The default rewrite forwards unsigned reads to the configured bucket path. Restrict the services to a trusted development network. A running container alone does not provision that bucket or its permissions.

Changing providers leaves existing files and database references in place. `local:media:restore` only restores missing local seed artwork. Review [media storage](media.md) before changing the provider for a populated database.

### Start the dependencies

```sh
corepack pnpm local:docker:config
corepack pnpm local:docker:up
corepack pnpm prisma:validate
corepack pnpm prisma:generate
corepack pnpm prisma:migrate:deploy
```

Wait for the dependency containers to become healthy before applying migrations. Inspect them with `docker compose -f infrastructure/docker/docker-compose.yml ps`. The first setup applies committed migrations. Use [`prisma:migrate:dev`](database.md#development-workflow) when authoring a new schema change.

The local Compose project starts PostgreSQL, Redis, and MinIO with persistent development volumes. The default service ports are PostgreSQL `5432`, Redis `6379`, MinIO API `9000`, and MinIO console `9001`. These are local development services; do not expose this Compose configuration on a public host.

For a new disposable development database only, set `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` in the private environment and initialize starter content:

```sh
corepack pnpm db:seed
corepack pnpm local:media:restore
```

The seed initializes system catalogues, starter pages and collections, development presentation assets, and configured staff accounts. It can also upgrade recognized earlier seed content. Review [Database](database.md) before rerunning it on an existing database. Normal staging releases run migrations and do not run seed or reset commands.

## Start the applications

```sh
corepack pnpm dev
```

This runs workspace `dev` scripts in parallel, including the worker and shared-package watchers. To run services in separate terminals:

```sh
corepack pnpm local:backend
corepack pnpm local:worker
corepack pnpm local:admin
corepack pnpm local:public
```

| Application | Local address                               | Notes                                           |
| ----------- | ------------------------------------------- | ----------------------------------------------- |
| Public      | `http://localhost:3000`                     | Default-language Home                           |
| Admin       | `http://localhost:3001/login`               | Staff credentials created in the local database |
| API         | `http://localhost:4000/api/v1`              | All controller paths share this prefix          |
| Liveness    | `http://localhost:4000/api/v1/health`       | Process is serving HTTP                         |
| Readiness   | `http://localhost:4000/api/v1/health/ready` | Database and configured Redis probe             |

The Next.js launchers resolve the root environment file. The backend development script restores missing local seed media before starting its watcher. Odoo delivery defaults off. For an isolated simulation, use synthetic data, local PostgreSQL and Redis, `ODOO_SYNC_ENABLED=false` and `ODOO_SIMULATION_ENABLED=true` on the API and worker, with the same queue prefix and `APP_ENV=local`. Save a route and run the synthetic test at `/forms/odoo/settings`. Review `/forms/odoo` for a `SIM-` result. No Odoo account, approved origin or profile key is needed for simulation.

For local dashboard configuration, API and worker development commands can [load a private provider file](../../infrastructure/scripts/local-provider-environment.mjs) from the ignored `.local-storage/provider-dev/.env` with access restricted to your account. Only `APP_ENV=local` outside CI and test runs can use this file. It supplies missing values for `INTEGRATION_ENCRYPTION_KEY`, `ODOO_ALLOWED_ORIGINS` and `SMTP_ALLOWED_HOSTS`. It cannot enable delivery. Restart the local API and worker to reload it. Keep test and production keys separate.

Keep external provider tests separate. The [connection check](api-reference.md#odoo-api) can contact an approved Odoo origin. Use injected test responses for development. For [SMTP verification](system-security-mail.md#test-and-diagnose), use a private capture inbox with synthetic accounts. See [Integrations and jobs](integrations-and-jobs.md) for delivery and recovery.

### Verify a clean start

1. Open the readiness endpoint. Expect HTTP 200 and `status` of `ready`. HTTP 503 calls for a database and Redis connectivity check.
2. Open Home and switch language. Verify that the configured default locale uses the unprefixed path. Open a published detail page and inspect a visible image request under `/uploads/`.
3. Sign in to the dashboard with the local staff account. Check [General settings](general-settings.md), then open a page preview. Verify a matching public and Admin origin pair.
4. If images return JSON or HTML, compare `MEDIA_PROXY_TARGET` with the selected adapter. Restart both Next.js development processes after changing proxy configuration.

## LAN access and proxy configuration

Use `NEXT_PUBLIC_API_BASE_URL=/api/v1` in browser code. Point `API_INTERNAL_BASE_URL` to the API base including `/api/v1`, and `API_PROXY_TARGET` to its origin. `MEDIA_PROXY_TARGET` points to the storage origin and path serving the bucket or local uploads. Never put a database connection, storage key, or integration secret in a `NEXT_PUBLIC_*` variable.

The API port is configurable through `PORT`. For example, when using port 4100,
set `PORT=4100`, `API_INTERNAL_BASE_URL=http://localhost:4100/api/v1`, and
`API_PROXY_TARGET=http://localhost:4100` together. Keep `MEDIA_PROXY_TARGET` aligned
with the configured storage provider. Browser requests continue to use the same
origin's `/api/v1` and `/uploads` paths.

Leave unused optional CAPTCHA secrets empty when CAPTCHA is disabled. Supplied
secret values still undergo environment validation, including their minimum length.

When testing from another device, add the actual development hostnames to `NEXT_ALLOWED_DEV_ORIGINS` if Next.js requires them, and use the device-reachable public/Admin origins in `CORS_ORIGINS`. The browser should still request the current origin's `/api/v1` and `/uploads` paths.

## Build and check

Keep development servers separate from production performance measurement. Public
development deliberately bypasses the production Data Cache. Build and start an isolated
production output for comparisons; never run dev and build against the same `.next`
directory. Label process-cold, warmed-after-deploy, warmed-after-invalidation, previously
unseen paths, and steady-warm measurements explicitly, with browser cache state recorded
independently. Do not reset PostgreSQL, Redis security keys, or media to simulate cold reads.

```sh
corepack pnpm lint
corepack pnpm format:check
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

See [Testing](testing.md) for browser setup, test data isolation, and performance requirements. Package-scoped checks use `corepack pnpm --filter <workspace-name> <script>`; the package READMEs list actual workspace names.

Use `corepack pnpm local:docker:logs` for local dependency logs. `corepack pnpm local:docker:down` stops and removes local service containers while retaining named volumes. Treat volume removal and database reset as separate destructive operations, never routine cleanup.
