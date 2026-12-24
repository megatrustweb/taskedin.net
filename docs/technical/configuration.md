# Configuration

The root [`.env.example`](../../.env.example) is a development template. Keep actual values in an ignored local `.env`, repository secret storage, or root-private host configuration. This document lists variable names and behavior without publishing deployment values.

The backend validates configuration in [`env.config.ts`](../../apps/backend-api/src/config/env.config.ts). Frontends and worker also read environment variables in their own entry points. Missing optional configuration is not a guarantee that a feature is operational.

## Environment profiles

Use the profile below to select the values each process needs. Some settings have development defaults that would point to the wrong services in a deployed environment.

| Concern               | Local development                                        | Staging                                           | Production                                                         |
| --------------------- | -------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| Process mode          | `APP_ENV=development` and `NODE_ENV=development`         | `APP_ENV=staging` and `NODE_ENV=production`       | `APP_ENV=production` and `NODE_ENV=production`                     |
| Browser               | Same-origin `/api/v1` and `/uploads/` via Next rewrites  | Same paths via staging gateway                    | Same paths via production gateway                                  |
| Public and Admin URLs | Localhost on ports 3000 and 3001, or a matching LAN pair | Distinct staging HTTPS origins                    | Approved production HTTPS origins                                  |
| Database and Redis    | Local PostgreSQL, Redis and development namespace        | Private staging services and namespace            | Dedicated production state and credentials                         |
| Media                 | Local API path or MinIO development bucket               | Persistent local volume backed up with PostgreSQL | S3-compatible storage with separate delivery and recovery policies |
| Account email         | Disabled or local capture                                | Isolated mail capture                             | Verified SMTP with TLS for invitations and recovery                |
| CRM                   | Optional isolated simulation                             | Simulation and live sync off                      | Simulation and live sync off                                       |
| Development tools     | Optional Swagger and development seed                    | Swagger off, reviewed migrations                  | Swagger off, reviewed migrations                                   |

### Required inputs by process

| Process           | Supply directly                                                                                                                                                 | Feature-specific inputs                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Public            | `PUBLIC_SITE_URL`, `ADMIN_SITE_URL`, `API_INTERNAL_BASE_URL`, `NEXT_PUBLIC_API_BASE_URL`                                                                        | Local proxy destinations, revalidation key, analytics and security contact            |
| Admin             | `PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_BASE_URL`                                                                                                                   | Local proxy destinations and allowed development origins                              |
| API               | `DATABASE_URL`, `JWT_SECRET`, `PASSWORD_RESET_TOKEN_SECRET`, `PUBLIC_SITE_URL`, `ADMIN_SITE_URL`, environment, allowed origins, queue and storage configuration | MFA encryption, mail, Turnstile, revalidation, upload scanning and backup evidence    |
| Worker            | Matching `DATABASE_URL`, `REDIS_URL`, `QUEUE_PREFIX` and environment                                                                                            | Simulation or approved live mode, profile key, approved destinations and retry limits |
| Migration process | Target `DATABASE_URL` with the reviewed schema privileges                                                                                                       | Seed identity and storage credentials only for the separate development seed          |

Keep the database URL, storage credentials and mail passwords out of both Next.js runtimes. The API requires Redis and a configured Admin origin in staging and production. Use distinct high-entropy signing and reset secrets. Keep a stable `MFA_ENCRYPTION_KEY` before enrollment and retain the key with protected recovery material. See [factor recovery](system-security-mail.md#authenticator-enrollment).

### When settings take effect

```mermaid
flowchart TD
    Choice{What changed?} -->|Browser build inputs| Build[Rebuild affected Next.js bundles]
    Choice -->|Service environment| Start[Recreate affected processes]
    Choice -->|CMS values| Save[Versioned save in General]
    Choice -->|DNS or gateway| Route[Validate TLS and path mapping]
    Save --> Cache[Refresh public data and check metadata]
    Build --> Test[Check both browser origins]
    Start --> Test
    Route --> Test
    Cache --> Test
```

Next.js [inlines public variables at build time](https://nextjs.org/docs/app/guides/environment-variables#bundling-environment-variables-for-the-browser). Build the browser API base as `/api/v1`. Keep internal destinations behind the server boundary. [Core settings](general-settings.md) control published addresses. The gateway, trusted origins, TLS and private service discovery remain operator configuration. [Application versions](versioning.md) come from the release packages.

## Runtime and network

| Variables                                                            | Purpose                                                                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                           | Runtime/build mode. Production cookie security uses this value.                                               |
| `APP_ENV`                                                            | `development`, `test`, `staging`, or `production`; `local` is normalized to `development`.                    |
| `PORT`                                                               | API listening port. App scripts select public and Admin ports.                                                |
| `PUBLIC_SITE_URL`, `SITE_BASE_URL`, `ADMIN_SITE_URL`, `API_BASE_URL` | Canonical site/service locations used by their consumers. Use approved environment-specific origins.          |
| `NEXT_PUBLIC_API_BASE_URL`                                           | Browser-visible API base; use same-origin `/api/v1`.                                                          |
| `API_INTERNAL_BASE_URL`                                              | Absolute server-to-server API base, including `/api/v1`.                                                      |
| `API_PROXY_TARGET`, `MEDIA_PROXY_TARGET`                             | Server-only Next.js proxy destinations for API and uploads.                                                   |
| `NEXT_ALLOWED_DEV_ORIGINS`                                           | Comma-separated hostnames permitted to request development assets.                                            |
| `CORS_ORIGINS`                                                       | Comma-separated exact browser origins; API credentials are enabled.                                           |
| `TRUST_PROXY_HOPS`                                                   | API accepts `0` or `1`; enable one trusted proxy only with a controlled gateway boundary.                     |
| `SWAGGER_ENABLED`                                                    | Explicit development/test opt-in for local API documentation. Rejected when enabled in staging or production. |

## Data and queues

| Variables      | Purpose                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | PostgreSQL connection used by Prisma and migrations. Credentials are server-only.                                 |
| `REDIS_URL`    | BullMQ, login protection, revocation, and API throttling state. Required in staging and production.               |
| `QUEUE_PREFIX` | Queue and security-state namespace. API and worker must agree. Use distinct namespaces for isolated environments. |

Do not point a development shell or browser suite at the staging database. Migration and content-sync commands use the selected environment's connection and can mutate data.

## Authentication and abuse protection

| Variables                                                                                        | Purpose                                                                                                         |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `JWT_SECRET`, `JWT_EXPIRES_IN`                                                                   | Staff session signing secret and ordinary expiry.                                                               |
| `AUTH_REMEMBER_ME_DAYS`                                                                          | Bounded persistent session duration.                                                                            |
| `PASSWORD_RESET_TOKEN_SECRET`, `PASSWORD_RESET_TOKEN_TTL_MINUTES`                                | Dedicated reset-token hashing secret and expiry. The backend requires a reset secret of at least 32 characters. |
| `AUTH_LOGIN_SOURCE_LIMIT`, `AUTH_LOGIN_SOURCE_WINDOW_SECONDS`, `AUTH_LOGIN_SOURCE_BLOCK_SECONDS` | Source-based login limits and cooldown.                                                                         |
| `AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT`, `AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS`                          | Account failure threshold and window.                                                                           |
| `AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS` through `AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS`    | Progressive cooldown stages; must be monotonically increasing.                                                  |
| `AUTH_LOGIN_SPRAY_DISTINCT_ACCOUNTS`, `AUTH_LOGIN_SPRAY_WINDOW_SECONDS`                          | Source spray detection across distinct account identities.                                                      |
| `AUTH_PASSWORD_RESET_SOURCE_LIMIT`, `AUTH_PASSWORD_RESET_SOURCE_WINDOW_SECONDS`                  | Reset-request limits by source.                                                                                 |
| `AUTH_PASSWORD_RESET_ACCOUNT_LIMIT`, `AUTH_PASSWORD_RESET_ACCOUNT_WINDOW_SECONDS`                | Reset-request limits by account.                                                                                |
| `AUTH_PASSWORD_RESET_RESPONSE_FLOOR_MS`, `AUTH_PASSWORD_RESET_RESPONSE_JITTER_MS`                | Bounded response timing controls.                                                                               |
| `RATE_LIMIT_TTL`, `RATE_LIMIT_LIMIT`                                                             | Default API throttle window in seconds and request count.                                                       |
| `PUBLIC_FORM_RATE_LIMIT_TTL`, `PUBLIC_FORM_RATE_LIMIT_LIMIT`                                     | Service-request submission throttle.                                                                            |
| `APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL`, `APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT`                   | Aggregate backend scan/chooser ceiling; the trusted gateway owns caller-aware limits.                           |

`ADMIN_SITE_URL` supplies the trusted dashboard origin for protected cookie-based writes, including logout. A deployed API requires Redis-backed protection; process-local security stores are development/test fallbacks.

## Media storage

| Variables                                                    | Purpose                                                         |
| ------------------------------------------------------------ | --------------------------------------------------------------- |
| `STORAGE_PROVIDER`                                           | `local` or `s3`.                                                |
| `MEDIA_LOCAL_UPLOAD_DIR`, `MEDIA_LOCAL_PUBLIC_PREFIX`        | Filesystem root and public prefix for local media.              |
| `MEDIA_UPLOAD_TEMP_DIR`, `MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS` | Private upload staging directory and stale-file cleanup age.    |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`                      | S3-compatible object store location.                            |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`                   | Server-only storage credentials.                                |
| `S3_PUBLIC_BASE_URL`, `S3_FORCE_PATH_STYLE`                  | Public root-relative/HTTP(S) base and endpoint addressing mode. |

Selecting `s3` requires the endpoint, region, bucket, credentials, and public base. A root-relative public base can be served through the gateway while the bucket endpoint remains private. See [Media](media.md).

## Mail and CAPTCHA

| Variables                                                                      | Purpose                                                                                                  |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `MAIL_TRANSPORT`                                                               | Server fallback, `disabled` by default or `smtp`. A saved dashboard profile takes precedence.            |
| `SMTP_TLS_MODE`                                                                | `tls`, `starttls`, or `capture`. Capture is for an isolated test mail service.                           |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`        | Validated mail connection, authentication, and sender settings.                                          |
| `SMTP_ALLOWED_HOSTS`                                                           | Comma-separated exact SMTP hostnames approved by the server for staff selection. No wildcard matching.   |
| `INTEGRATION_ENCRYPTION_KEY`                                                   | Private 32-byte random key encoded as 64 hexadecimal characters. Required to save SMTP and Odoo secrets. |
| `CAPTCHA_ENABLED`, `CAPTCHA_PROVIDER`                                          | Optional service-request CAPTCHA; implemented provider is Turnstile.                                     |
| `CAPTCHA_SECRET_KEY`, `CAPTCHA_SITE_KEY`, `CAPTCHA_HOSTNAME`, `CAPTCHA_ACTION` | Verification secret, public key, expected hostname, and action; all required when enabled.               |
| `CAPTCHA_VERIFY_TIMEOUT_MS`                                                    | Bounded verification timeout.                                                                            |

Configure an [SMTP provider](system-security-mail.md#configure-a-provider) in `/system/email`. Changes apply to every outbound message. The independent sending switch pauses all delivery. Reset and invitation delivery require a working transport. Disabled mail never returns a reset link. CAPTCHA verification is server-side and must match the configured hostname and action. See [staff security and email](system-security-mail.md) and [System operations](system-operations.md) for MFA keys, the optional scanner and the read-only backup receipt.

## Odoo

The API and worker must share their environment's `DATABASE_URL`, `REDIS_URL` and `QUEUE_PREFIX`. The [runtime gate](../../packages/shared-types-validation/src/odoo.ts) distinguishes disabled, simulation and live modes. Both delivery flags default off. Keep live delivery off for local development, staging and production until separately approved. Setting both flags to true is invalid.

| Setting                      | Behavior                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ODOO_SIMULATION_ENABLED`    | Defaults to false. Set to `true` in both processes only for local simulation.                                                                          |
| `APP_ENV`, `NODE_ENV`        | Set `APP_ENV` explicitly to `development`, `local` or `test`. Use `NODE_ENV=development` or `test`. The runtime gate also accepts an unset `NODE_ENV`. |
| `ODOO_SYNC_ENABLED`          | The live runtime requires `true`, simulation off, a destination policy and the encryption key. The profile still requires explicit activation.         |
| `ODOO_ADMIN_HOSTS_ENABLED`   | Defaults to false. Set to true on both processes to permit staff with credential and activation permissions to approve a new public HTTPS domain.      |
| `ODOO_ALLOWED_ORIGINS`       | Comma-separated canonical HTTPS origins, with no credentials, port, path, trailing slash, query or fragment. Use only approved provider hostnames.     |
| `INTEGRATION_ENCRYPTION_KEY` | The API and live worker need the same private key in one environment. Use a different key for every environment.                                       |
| `ODOO_SYNC_MAX_ATTEMPTS`     | Worker attempt limit from 1 to 10, default 3.                                                                                                          |
| `ODOO_SYNC_BACKOFF_MS`       | Initial retry delay from 1 to 300,000 ms, default 30,000.                                                                                              |
| `TASKEDIN_WORKER_AUTOSTART`  | Set to `false` to suppress startup when running the worker entry point in controlled tests.                                                            |

The static list and the Admin host option are independent. With both off, live delivery stays disabled. Admin-defined hosts use port 443, reject redirects and private or mixed DNS results, pin one verified address per connection and validate TLS against the saved name. Apply egress controls independently. Changing a destination requires a new credential set and a fresh connection check. Disabling the host option revokes destinations absent from the static list. The self-hosted deployment leaves external delivery off.

Simulation requires no provider credentials. Enable at least one route and simulation in the [Admin policy](admin-dashboard.md#odoo-in-forms). The simulation queue is `odoo-sync-simulation`. The live queue is `odoo-sync-live`. An unset `QUEUE_PREFIX` defaults to `taskedin-odoo-simulation` for both names. Use an isolated prefix per environment.

The [connection profile](database.md#integration-profiles) supplies the database, credentials and selected origin. Legacy server URL, database, username, password, API key and target variables do not provision this profile. Credential and connection actions are separate from delivery activation. An authorized connection check can contact the selected provider while delivery is paused. Restrict outbound network access and leave the origin list empty in simulation-only environments.

Store the encryption key outside the database, logs and client code. Back it up separately from the encrypted profiles. Re-encrypt or replace saved profiles under a coordinated recovery plan before rotating the key. See [Integrations and jobs](integrations-and-jobs.md).

## Content, analytics, and development initialization

`DEFAULT_LANGUAGE` supplies a fallback and seed language; the CMS `SiteSettings.defaultLanguage` controls normal published routes. `SEED_PUBLISH_STARTER_PAGES` controls starter publication. `SEED_SUPER_ADMIN_EMAIL` / `SEED_SUPER_ADMIN_PASSWORD` and optional `SEED_CONTENT_EDITOR_EMAIL` / `SEED_CONTENT_EDITOR_PASSWORD` create local staff only when supplied. Seed header destination variables configure initial managed links. Do not treat any seed contact details, media, pricing, or legal copy as approved production content.

Analytics identifiers are represented by `GA4_MEASUREMENT_ID`, `GTM_CONTAINER_ID`, `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, and `NEXT_PUBLIC_GTM_CONTAINER_ID`, alongside CMS settings. Use only assigned identifiers and inspect the consumer before choosing environment overrides. `SECURITY_CONTACT` optionally supplies an approved `mailto:` or HTTPS contact for the security text response. Do not invent an address to populate it.

The example also contains compatibility settings such as `SITEMAP_CACHE_SECONDS` and `ENABLE_REDIRECTS`; variable presence alone does not establish an active runtime switch. Consult the current sitemap and route proxy implementations before relying on them.

## Deployment configuration

Follow [local setup](local-development.md) for a workstation, [staging operations](operations.md) for the restricted staging controller or the [production runtime](production-runtime.md) for the company deployment. Each environment needs separate service credentials and persistent state.

`PUBLIC_REVALIDATION_ENABLED` defaults to `false`. Enabling it requires the same
server-only `PUBLIC_REVALIDATION_HMAC_SECRET` in API and public Next, generated
from at least 32 random bytes and encoded as 64 hex characters. The fixed
`PUBLIC_REVALIDATION_INTERNAL_URL` must end exactly in
`/api/internal/public-revalidate`, without credentials, query, or fragment. Missing
or invalid enabled configuration fails closed. Never prefix these with NEXT_PUBLIC.

Staging Compose passes only these explicit values to API/public, with the
internal URL fixed to `http://public:3000/api/internal/public-revalidate`. Put the
enabled flag and secret in the root-private Compose interpolation environment;
do not expose the API runtime environment file to Next. Install reviewed Compose
and gateway changes through host operations before enabling the flag. Worker and
Admin receive no new revalidation secret.

The staging Compose file consumes private configuration paths through `TASKEDIN_RUNTIME_ENV_FILE`, `TASKEDIN_WORKER_ENV_FILE`, and `TASKEDIN_BOOTSTRAP_ENV_FILE`, plus host-only database/Redis passwords and public/Admin origins. Never render expanded Compose configuration into a shared log because interpolation can contain secrets. Use `config --quiet` for validation. Host access is managed independently for each environment.
