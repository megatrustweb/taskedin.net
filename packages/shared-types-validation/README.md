# Shared types and validation

`@taskedin/shared-types-validation` defines common TypeScript types, Zod schemas, permission dependencies, and allowlisted public/CMS contracts. The API validates writes and persisted configuration; frontends validate public responses and structured editor values against these contracts.

## A contract across applications

```mermaid
flowchart TD
    Rules[Schema and public types] --> Editor[Admin field validation]
    Rules --> API[API input and projection checks]
    Rules --> Renderer[Public rendering contract]
    Editor -->|Draft| API
    API -->|Safe public fields| Renderer
```

When introducing a new field, test one previously saved record, a valid new value and an invalid input at the API boundary. Confirm that the public projection exposes only the fields its renderer needs.

| Source group                                                                            | Responsibility                                               |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `admin-permissions`, `authenticated-staff`, `administration-contracts`                  | Permission catalogue/dependencies and staff/Role contracts   |
| `page-composition`, `public-widget-presentation`, `public-home-widget-contracts`        | Sections, presentation presets, and renderer content         |
| `public-theme`, `public-shell`, `public-page-tree`                                      | Theme/header/navigation and route-reachability contracts     |
| `public-feature`, `public-pricing`, `public-faqs`, `public-onboarding`, `public-policy` | Collection and purpose-specific public values                |
| `public-media`, `public-url`, `public-cta`                                              | Validated media, destinations, and actions                   |
| `popup-campaign`, `popup-lead`, `app-download`, `custom-code`                           | Campaign, capture, download, and isolated document contracts |
| `document-security`                                                                     | Frontend document CSP construction                           |
| `managed-rotating-text`, `iso-country`                                                  | Safe managed-text syntax and canonical country values        |

The root export aggregates schemas and types. Focused runtime subpaths include `managed-rotating-text`, `iso-country-values`, `public-form-runtime`, `public-media-values`, `public-theme-values`, `public-url-sanitizers`, `public-widget-presentation-values`, and `service-request-form-values`. Prefer an existing focused export for a browser hot path when it avoids importing unrelated schemas; preserve the browser-runtime tests when changing exports.

```sh
corepack pnpm --filter @taskedin/shared-types-validation build
corepack pnpm --filter @taskedin/shared-types-validation lint
corepack pnpm --filter @taskedin/shared-types-validation typecheck
corepack pnpm --filter @taskedin/shared-types-validation test
```

`dev` runs a TypeScript watcher; build is `--noEmit`. Source exports are consumed through the workspace toolchain. A schema change must be coordinated with editors, persistence/public projection, rendering, and existing content compatibility.

Read [architecture](../../docs/technical/architecture.md), [Page builder](../../docs/technical/page-builder.md), [API reference](../../docs/technical/api-reference.md), and [security](../../docs/technical/security.md).
