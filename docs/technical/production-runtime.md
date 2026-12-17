# Production containers

This runbook deploys the [production Compose definition](../../infrastructure/production/compose.yml) on a Linux x86-64 Docker host with a trusted HTTPS gateway. It expects private PostgreSQL 16, Redis 7, compatible object storage and a private container registry. The network and data services are provisioned separately. Complete [production readiness](production.md) before switching traffic.

## Build the selected source

Use a clean checkout of the reviewed commit. Verify the lockfile, dependency audit, native CPU support and [test results](testing.md). Use a trusted builder with access to the approved registry. Set `IMAGE_PREFIX` to a registry and repository namespace without a trailing slash. Registry authentication belongs to the builder. The Dockerfile builds native image libraries for the target platform and also supplies the migration tooling.

```sh
set -eu
: "${IMAGE_PREFIX:?set the private registry namespace}"
revision=$(git rev-parse HEAD)
for target in public admin api worker bootstrap
do
  docker buildx build --platform linux/amd64 \
    --file infrastructure/self-hosted/Dockerfile --target "$target" \
    --label "org.opencontainers.image.revision=$revision" \
    --tag "$IMAGE_PREFIX/$target:$revision" --push .
done
```

Record the registry manifest digest for every target, including the bootstrap image. Check each revision label and scan the final images. Compose selects digests. A rebuilt tag may identify different bytes.

## Host configuration

Keep all four configuration files outside the checkout, readable only by the deployment account. Use the [configuration reference](configuration.md) for exact application variables. Never export a fully expanded Compose configuration to logs.

| Input                                            | Required contents                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host file `/etc/taskedin-production/release.env` | `IMAGE_PREFIX`, `PUBLIC_DIGEST`, `ADMIN_DIGEST`, `API_DIGEST`, `WORKER_DIGEST`, `BOOTSTRAP_DIGEST` using 64 lowercase hex digits per digest, without the algorithm prefix                                                                                                                                      |
| Same host file                                   | Exact HTTPS origins `PUBLIC_SITE_URL` and `ADMIN_SITE_URL` without trailing slashes, plus absolute paths `API_ENV_FILE`, `WORKER_ENV_FILE`, `MIGRATION_ENV_FILE`. Set `SECURITY_CONTACT` only with an approved destination                                                                                     |
| API file                                         | Dedicated `DATABASE_URL`, `REDIS_URL`, `QUEUE_PREFIX`, `JWT_SECRET`, `PASSWORD_RESET_TOKEN_SECRET`, `MFA_ENCRYPTION_KEY` and S3 settings. Retain keys required to decrypt previously saved data. Configure approved SMTP with authenticated TLS and confirm actual delivery before relying on account recovery |
| Worker file                                      | Private database and Redis connections, same production queue prefix. Keep external Odoo delivery disabled                                                                                                                                                                                                     |
| Migration file                                   | Production `DATABASE_URL` for a dedicated schema owner with migration rights. Keep this identity separate from routine application credentials                                                                                                                                                                 |

Use routable private service names inside containers. A loopback database address would target the container itself. Keep secrets out of public variables and image layers. The runtime has one trusted proxy hop and uses the ordinary content cache lifetime. Immediate revalidation requires a separately configured private callback.

## Map the two HTTPS hosts

| Incoming request        | Destination                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Public pages and assets | Host loopback port 3200                                                                                      |
| Admin pages and assets  | Host loopback port 3201                                                                                      |
| Both hosts, `/api/v1/`  | Host loopback port 4200 with the original URI and method, including PATCH                                    |
| Both hosts, `/uploads/` | Read-only media origin for the public object namespace. Map the suffix to the stored object key exactly once |

Forward the original host and HTTPS scheme, replace untrusted forwarded client addresses, cap uploads in line with [media limits](media.md), preserve range requests and block public access to internal warm-up, revalidation and API documentation routes. Set a single canonical host and redirect HTTP to HTTPS. Test both hosts with a real image and a PDF. When validating a legacy local-file origin, the API requires the entire `/uploads/` prefix. Map existing media keys and URLs before moving storage.

The S3 adapter requests the `public-read` ACL. Verify the chosen service supports that operation on a dedicated public-media bucket. Test permissions, MIME types, upload, edit, download and delete using isolated fixtures. Keep private data and backups separate. Do not enable traffic if the storage policy is incompatible.

## Activation and recovery

1. Verify the target database and object namespace. Rehearse migrations against an isolated restore. Confirm the previous image set can read the upgraded schema. Capture a matched database, media and configuration recovery point.
2. Validate the configuration and pull the selected images before starting the maintenance window.

```sh
docker compose --env-file /etc/taskedin-production/release.env -f infrastructure/production/compose.yml --profile tools config --quiet
docker compose --env-file /etc/taskedin-production/release.env -f infrastructure/production/compose.yml --profile tools pull
```

3. Drain traffic and pause existing writers during migration. Run the single-use migration task once. Stop on any failure. Never seed an existing database. A fresh database also needs approved roles, staff, content and media before it can serve the site.

```sh
docker compose --env-file /etc/taskedin-production/release.env -f infrastructure/production/compose.yml run --rm migrate
docker compose --env-file /etc/taskedin-production/release.env -f infrastructure/production/compose.yml up -d --wait --wait-timeout 180
```

4. Verify readiness and review the actual website, both languages, media, staff login, preview and a reversible settings change in the acceptance environment. Check canonical links, sitemap, robots, redirects and error rates before enabling the public routes.
5. For a compatible rollback, restore the previous digest selections and restart the application stack. For incompatible schema changes, keep writes paused, preserve newer records and use the rehearsed recovery plan. Image rollback never reverts migrations. Follow [Operations](operations.md) for data preservation principles.
