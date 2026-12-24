# Company release workflow

[Developer guides](index.md) · [Versioning](versioning.md) · [Production handover](production.md)

The company keeps the latest deployment-ready source on `main`. Each approved release has an [annotated tag](versioning.md#source-snapshots) at the reviewed commit. A push stores the source. The development team runs the checks below and hands the approved revision to IT. Publishing source does not start a deployment or contact a staging host.

```mermaid
flowchart TD
    Edit[Update affected application versions] --> Verify[Run local checks]
    Verify --> Review{Source and migrations approved?}
    Review -->|No| Fix[Correct and retest]
    Fix --> Verify
    Review -->|Yes| Snapshot[Publish main and an annotated version tag]
    Snapshot --> Record[Record revision and image digests]
    Record --> IT[IT rehearses recovery and migration]
    IT --> Production[Approve and activate production]
    Production --> Smoke[Verify routes, media and version labels]
```

## Prepare and check the source

1. Use a full checkout. Compare the work with the last deployed revision and update [application versions](versioning.md). Keep API and worker versions aligned.
2. Follow [local setup](local-development.md) to install dependencies from the frozen lockfile, generate Prisma Client and prepare isolated services. Run the checks below at the workspace root.
3. Run the [browser, accessibility and performance suites](testing.md) with disposable test data. Review database migrations independently. Record failures, skipped checks and their impact.
4. Commit focused changes using Conventional Commits. For example, `fix(api): reject stale section updates` describes a compatible API fix. Exclude credentials, local settings, uploads, generated output and backups.

```sh
corepack pnpm release:check
corepack pnpm local:qa
corepack pnpm deployment:readiness
corepack pnpm security:audit
corepack pnpm security:audit:all
corepack pnpm repo:policy --history
corepack pnpm repo:commits
```

For subsequent releases pass the previous deployment's full commit ID to `release:check`. Run the host-specific checks on Linux with the prerequisites in [Testing](testing.md). The publication policy scans the history reachable from the selected revision. Release operators can set `PUBLICATION_RESTRICTED_TERMS` outside Git to add private names and path fragments to the checks for commit titles, file paths and documentation. Use a comma or newline between literal values. Keep this list in the local release environment. The commit-title check accepts `--range <git-range>` for multiple commits.

## Hand over to IT

For 1.1.0, follow the [upgrade checklist](upgrade-1.1.md) and [one-time editorial transfer](content-release.md). Deliver approved content, media and checksums through a separate private channel. Git contains the transfer tooling and documentation.

Record the approved commit, application versions, test results, database migration set and image digests. IT supplies host configuration, secrets and the recovery point. Follow the [production runbook](production.md) and [container procedure](production-runtime.md) before changing traffic. Verify the dashboard versions and public routes after activation.
