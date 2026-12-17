# Page builder engine

`@taskedin/cms-page-builder-engine` provides framework-independent routing/content utilities and the policy boundaries shared by CMS authoring and public rendering. Database transactions and Admin UI live in the application workspaces.

## Content handling

```mermaid
flowchart TD
    Input[Authored section] --> Policy{Content type}
    Policy -->|Article| Article[Clean HTML and retain figure references]
    Policy -->|Policy document| Legal[Sanitize each locale independently]
    Policy -->|Custom Code| Sandbox[Validate isolated document]
    Article --> Render[Prepare server-rendered content]
    Legal --> Render
    Sandbox --> Frame[Render in sandboxed frame]
```

Apply the same policy when writing and rendering. [Section ownership](../../docs/technical/page-builder.md#ownership-model) explains where to persist the result.

| Source                                 | Responsibility                                                                                              |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/index.ts`                         | Page/widget contracts, localized route resolution, breadcrumbs, sitemap helpers, and missing-content checks |
| `src/policy-rich-text.ts`              | Allowlisted policy HTML sanitization and bounded heading/table-of-contents preparation                      |
| `src/blog-rich-text.ts`                | Article HTML, safe links and stable heading IDs for each text segment                                       |
| `src/custom-code-policy.ts`            | Dedicated Custom Code HTML/CSS/JavaScript policy                                                            |
| `src/custom-code-javascript-policy.ts` | External module loading detection                                                                           |
| `src/custom-code-document.ts`          | Isolated document generation, CSP, theme tokens, and bounded message bridge                                 |

The default locale has no prefix; the secondary locale does. Route utility fallback behavior does not translate content. Policy documents use their stricter locale rules in application consumers.

Use `sanitizeBlogRichText` at the CMS write boundary and `prepareBlogDocument` on the rendering server. Assign each article segment its own heading prefix. Images use structured Media Library references outside HTML, so they keep their localized captions and participate in dependency checks.

```sh
corepack pnpm --filter @taskedin/cms-page-builder-engine build
corepack pnpm --filter @taskedin/cms-page-builder-engine lint
corepack pnpm --filter @taskedin/cms-page-builder-engine typecheck
corepack pnpm --filter @taskedin/cms-page-builder-engine test
```

`dev` runs a TypeScript watcher. Build/typecheck use `--noEmit`; this workspace does not create a distribution bundle. Consumers resolve shared source through the repository toolchain.

Read [Page builder contracts](../../docs/technical/page-builder.md), [public routing](../../docs/technical/public-website.md), and [security](../../docs/technical/security.md). In particular, Custom Code must remain a sandboxed document and must not enter a parent DOM rendering path.
