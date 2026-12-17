# Public website

The [General settings contract](../../docs/technical/general-settings.md) covers brand assets, localized metadata, dynamic crawler files, the maintenance notice and optional analytics.

`@taskedin/public-website` is the Next.js marketing application. It renders published bilingual CMS Pages, the shared public shell, collection-backed sections, metadata, and isolated progressive enhancements. It does not provide public accounts or process payments.

## From request to page

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Public Next.js
    participant A as Backend API
    B->>N: Request localized path
    N->>A: Resolve route without caching
    alt Redirect or confirmed missing page
        N-->>B: Redirect or localized 404
    else Published path
        N->>A: Load page, settings and required collections
        A-->>N: Published fields and media references
        N-->>B: HTML with metadata and localized sections
        B->>B: Enhance interactive controls
    end
```

Start in [the request proxy](src/proxy.ts) for unexpected redirects. For correct paths showing stale data, inspect [the server API client](src/lib/api-client.ts) and [cache policy](../../docs/technical/architecture.md#runtime-and-cache-boundaries). For a wrong canonical host, compare [the SEO helper](src/lib/seo.ts) with [Core settings](../../docs/technical/general-settings.md#core-addresses).

## Interfaces

- Server Components call the public API through `API_INTERNAL_BASE_URL`.
- Browser forms use same-origin `/api/v1`; development rewrites use `API_PROXY_TARGET` and `MEDIA_PROXY_TARGET`.
- Contact reuses a request UUID for an unchanged draft after a failed or lost response. A fresh CAPTCHA token keeps the same UUID. Changing the draft or completing the request starts a new submission. [CRM routing](../../docs/technical/integrations-and-jobs.md) stays on the server.
- Shared validation defines presentation, public media/collection, destination, and form contracts.
- Page purpose selects business behavior; renderer registration selects section implementation. Templates supply copied content rather than live inheritance.

## Source map

The [Blogs index](src/styles/blogs-index.css) groups card and discovery styles in the same route-specific stylesheet. The [blog layout guide](../../docs/technical/public-website.md#blog-layout) covers spacing and the shared CMS width setting.

The [Blog Post V2 renderer](src/components/widgets/blog-detail) uses the existing hero and article sections. See [content ownership and fallback behavior](../../docs/technical/public-website.md#blog-post-v2). The common shell owns the complete footer presentation on every public route.

Home and Pricing use the [same plan projection](src/components/widgets/pricing-plan-view.ts) for fixed prices, starting prices and quote requests. The [pricing guide](../../docs/technical/public-website.md#pricing-and-quote-requests) covers module images, billing visibility, form validation and safe retries.

| Path             | Responsibility                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `src/app`        | Root/catch-all pages, metadata handlers, preview, download routes, and sandbox document route |
| `src/components` | Shared shell, registered section renderers, and interactive components                        |
| `src/lib`        | API clients, routes/localization, metadata, theme, media, and collection requirements         |
| `src/styles`     | Public presentation and responsive styles                                                     |
| `src/proxy.ts`   | Document CSP, language context, redirects, and not-found routing                              |
| `public`         | Committed static brand/runtime assets                                                         |

The [popup scheduler](../../docs/technical/public-website.md#popup-scheduling) coordinates timed and scroll-triggered campaigns with the mobile drawer, forms and other dialogs.

[Page metadata](../../docs/technical/page-builder.md) supplies a structured search image separately from social previews. The document proxy preserves queries on generated Arabic aliases and retains the current page when an old slug is reused.

## Commands

From the repository root:

```sh
corepack pnpm --filter @taskedin/public-website dev
corepack pnpm --filter @taskedin/public-website build
corepack pnpm --filter @taskedin/public-website start
corepack pnpm --filter @taskedin/public-website lint
corepack pnpm --filter @taskedin/public-website typecheck
corepack pnpm --filter @taskedin/public-website test
```

Development/start use port `3000`; build uses Next.js webpack mode. Predev/prebuild generate content-addressed public style assets. Edit their source inputs, not generated manifests. The root launcher resolves the repository environment.

Read [public behavior and routing](../../docs/technical/public-website.md), [Page builder contracts](../../docs/technical/page-builder.md), [configuration](../../docs/technical/configuration.md), and [testing](../../docs/technical/testing.md). Check both locales across all supported widths, reduced motion, and initial server rendering after presentation changes.
