# Application releases

The [1.1.0 release](whats-new.md) ships **Public v1.1.0**, **Admin v1.1.0** and **API v1.1.0**. The worker follows the API release. Check for dashboard-specific environment overrides before verifying the displayed versions. The three labels use the full major, minor and patch numbers from the application manifests. OpenAPI reads the same API version.

## Before a release

1. Select the last deployed Git revision as the baseline. Review the complete change since that revision.
2. Increment each affected application's `version` in its package manifest. Use a patch for a compatible fix, a minor version for compatible functionality and a major version for a breaking contract. Reset lower components to zero on minor and major increments.
3. Keep the API and worker at the same version. Check downstream applications for shared changes and build-time dependencies. The workspace root tracks the system release shown in the SBOM.
4. Stage the application changes and version changes together. Run the comparison from the repository root, then the validation suites in [Testing](testing.md). Record the revision, versions, migration set and image digests in the release record.

```sh
corepack pnpm release:check <previous-full-commit-sha>
```

Use a 40-character Git commit ID. The local comparison includes tracked working changes and staged additions. Without a baseline the command checks the version format and API/worker alignment only.

| Change                                                   | Manifests to increment                          |
| -------------------------------------------------------- | ----------------------------------------------- |
| Website renderer, styles, public images or public routes | `apps/public-website`                           |
| Staff workflows, dashboard or editor                     | `apps/admin-dashboard`                          |
| API, database, storage, worker or Odoo                   | `apps/backend-api` and `apps/background-worker` |
| Page builder engine                                      | Public and API group                            |
| Shared validation contracts                              | All applications                                |

For the initial release, run `corepack pnpm release:check` without a baseline and record the accepted commit. For each later release, pass the last deployed commit explicitly and review all intervening changes. Documentation and tests alone may ship without an application bump. Review infrastructure, root-level lockfile and deployment changes separately for runtime impact. The check cannot infer every dependency from a file path.

## Verification

Build once for the intended environment. Verify the tested commit and image identities, then compare the three labels on Dashboard with the manifests. Keep the prior image selections and data recovery point until checks pass. See [Release workflow](release-workflow.md) and [Operations](operations.md).
