# Database package

The [one-time 1.1.0 content release](../../docs/technical/content-release.md) is an explicit operation distinct from the development seed and schema migrations.

`@taskedin/database` owns the PostgreSQL Prisma schema, committed migrations, generated client, composition inspection, and development seed. Runtime consumers import `@taskedin/database/client`; the generated directory is local output.

The pricing migration preserves previous numeric amounts and defaults plans to quote requests. Quotes retain their plan and module snapshots after plan removal. Module deletion removes plan links while retaining section data for reassignment. Review the [pricing data contract](../../docs/technical/database.md#plans-and-quotes) before modifying plan or submission records.

## Schema and data changes

```mermaid
flowchart LR
    Model[Prisma schema] --> Code[Generate local client]
    Model --> Dev[Create migration on development database]
    Dev --> Review[Review SQL and data impact]
    Review --> Rehearse[Test on isolated restore]
    Rehearse --> Apply[Deploy committed migrations]
    Apply --> Check[Verify content and relationships]
```

Client generation changes build inputs. Migrations change the target database. Use the [content transfer guide](../../docs/technical/content-synchronization.md) for separately reviewed editorial updates.

| Path                            | Responsibility                                                             |
| ------------------------------- | -------------------------------------------------------------------------- |
| `prisma/schema.prisma`          | Models, enums, relations, and Prisma client configuration                  |
| `prisma/migrations`             | Ordered reviewed schema/data migrations                                    |
| `prisma/seed.ts`, `prisma/seed` | Development catalogues, starter content, and recognized seed upgrades      |
| `prisma/seed/assets`            | Committed development assets consumed by seeding                           |
| `scripts`                       | Root-environment resolution, Prisma wrappers, and composition verification |
| `generated/prisma-client`       | Generated private Prisma client; never edit or commit                      |

From the repository root:

```sh
corepack pnpm prisma:validate
corepack pnpm prisma:generate
corepack pnpm prisma:migrate:dev
corepack pnpm composition:verify
corepack pnpm --filter @taskedin/database test
corepack pnpm --filter @taskedin/database typecheck
```

Use `prisma:migrate:dev` only for development. Deployments use `corepack pnpm prisma:migrate:deploy`. `corepack pnpm db:seed` initializes/updates development starter content and is never part of normal server release. It is not a harmless replacement for a migration or guarded content import.

The package also exposes `build`, `lint`, `prisma:seed`, and `prisma:studio` scripts. Studio requires the intended private database environment. Build uses `tsc --noEmit`; client generation is a separate prerequisite.

Read the [data model and migration guide](../../docs/technical/database.md), [Page builder contracts](../../docs/technical/page-builder.md), [content synchronization](../../docs/technical/content-synchronization.md), and [backup/restore](../../docs/technical/operations.md) before changing persisted data.
