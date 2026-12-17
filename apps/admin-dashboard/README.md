# Admin dashboard

`@taskedin/admin-dashboard` is the staff-only Next.js CMS application. It manages Pages, Block defaults, Templates, campaigns, collections, media, navigation/footer, site/Branding settings, requests, Roles, staff, and audit views.

The browser uses same-origin `/api/v1` with an HTTP-only staff session cookie. API guards and domain policies enforce access; permission-aware UI controls reflect that access. Bilingual editors preserve independently authored Arabic and English values. Public preview is separate from publication.

The [General settings editor](../../docs/technical/general-settings.md) groups seven permission-filtered tabs under `/general`. Reuse `src/features/general` for tab-level validation, save handling and managed link dialogs.

## Edit a page safely

```mermaid
flowchart TD
    Login[Sign in] --> Read[Load page and section versions]
    Read --> Draft[Edit Arabic and English values]
    Draft --> Check[Validate fields and save changes]
    Check --> Outcome{API response}
    Outcome -->|Conflict| Reconcile[Preserve edits and compare versions]
    Outcome -->|Invalid fields| Draft
    Outcome -->|Success| Preview[Review protected preview]
    Preview --> Publish[Publish with permission]
    Publish --> Verify[Check both public paths]
```

A page save can span several requests. Inspect the first failed response and keep the draft open. Already accepted sections retain their server versions. [Page builder contracts](../../docs/technical/page-builder.md) explain retry behavior and the difference between editing defaults and editing a page.

## Source map

| Path                   | Responsibility                                                            |
| ---------------------- | ------------------------------------------------------------------------- |
| `src/app`              | Public auth screens and protected module routes                           |
| `src/components`       | Shared layout, tables, forms, dialogs, and composition editors            |
| `src/features`         | Focused feature workflows                                                 |
| `src/i18n`             | Admin locale messages and direction behavior                              |
| `src/lib`              | API client, session/preferences, module configuration, and editor helpers |
| `api-proxy-config.mjs` | Same-origin API/media rewrite contract                                    |

The Blocks Library is `/pages/blocks`; there is no `/pages/widgets` route or alias. Standard section content uses shared schemas and structured controls. The dedicated Custom Code editor retains its sandbox policy.

Site Settings lists one Main header and one Main footer at `/site/header` and `/site/footer`. Their `/main` editors share a trusted visual preview and explicit Save changes action. Preserve independent locale data, feature icons, the existing footer policy bar, version checks and complete sibling order when extending `src/features/site-structure`.

## Page management

Site Settings opens [General](../../docs/technical/general-settings.md), Header and Footer. The dashboard also exposes [role-based administration](../../docs/technical/administration.md), [System operations](../../docs/technical/system-operations.md) and [security and email](../../docs/technical/system-security-mail.md). The server enforces the same access requirements on direct requests.

The [Page editor](../../docs/technical/page-builder.md) manages search and sharing images independently. Page and taxonomy menus use a shared [deletion review](../../docs/technical/cms-deletions.md). Templates and Blocks support archive and restore.

## Popups

The [Popups menu](../../docs/technical/admin-dashboard.md#popups) owns campaign editing, type defaults and leads. Use the existing visual editor to edit a default snapshot or a campaign independently.

## Pricing and quotes

The Pricing menu opens searchable lists at `/pricing/plans`, `/pricing/modules` and `/pricing/comparison-table`. Each list has dedicated `/new` and `/:id` editors. The shared catalog workflow lives in `src/features/pricing`. Plans default to **Request a quote**. Editors can switch to **Fixed price** or **Starting from**, inspect both languages in the card preview and select included modules. Module editors choose an image from the Media Library.

Staff use `/pricing/quote-requests` and `/pricing/quote-requests/:id` to review requests and confirm stage changes. These screens in `src/features/pricing-quotes` require Forms permissions. See [Pricing and quote requests](../../docs/technical/admin-dashboard.md#pricing-and-quote-requests) for stage transitions and version checks.

## Odoo simulation

Open `/odoo` for aggregate activity and `/odoo/logs` for paged results. Entries distinguish local simulations from records outside the simulation. A queue receipt confirms acceptance for processing. Refresh the log to see the final result. A successful simulation confirms local processing only.

Staff with `odoo.read` can inspect the current settings and logs. With `odoo.configure`, staff can select the eligible CRM request types at `/odoo/settings`, adjust the phone field and optional details at `/odoo/field-mapping`, and save with a version check. The server determines whether local simulation is available. When enabled, **Run a simulation** creates a synthetic request using saved settings. The screen accepts no credentials, free-form payloads or network destinations.

The `/odoo/failed-queue` view lists failed operations. Only staff with `odoo.retry` can request another attempt for a server-approved simulated record. Check uncertain outcomes before considering any further action. Technical support and popup leads stay outside this simulation.

## Article editing

Blog post pages use the standard composition inspector. The page title and the saved article settings supply the title, excerpt, cover, author, reading times, category and tags. Saving the article settings refreshes the protected preview. The header can override the title and introduction independently in each language and select a shared cover. Clearing an override restores the linked value. Other page purposes keep the standard inner hero controls.

The article text editor inserts images from the Media Library. Each language owns its introduction and up to 20 figures. A figure contains the media ID, optional alternative text and caption, and the text that follows it. The insertion tool keeps links, lists and tables intact. Moving an image preserves paragraph order. Removing it after confirmation joins the text on each side and leaves the library file intact. Headings in the text generate the contents list. The inspector also manages reader labels, contents visibility, the copy button, tags and fallback details.

Edits use the existing page and section versions, permissions and save flow. Preview receives public media fields only. Media validation and rich text sanitization remain server responsibilities. Resolve a failed save in the draft before retrying.

## Commands

```sh
corepack pnpm --filter @taskedin/admin-dashboard dev
corepack pnpm --filter @taskedin/admin-dashboard build
corepack pnpm --filter @taskedin/admin-dashboard start
corepack pnpm --filter @taskedin/admin-dashboard lint
corepack pnpm --filter @taskedin/admin-dashboard typecheck
corepack pnpm --filter @taskedin/admin-dashboard test
```

Run from the repository root. Development uses Turbopack on port `3001`; production start also uses `3001`. The root-environment launcher supplies private server configuration. Tests combine Vitest and proxy configuration tests.

Read [Admin modules and RBAC](../../docs/technical/admin-dashboard.md), [API reference](../../docs/technical/api-reference.md), [Page builder](../../docs/technical/page-builder.md), and [testing](../../docs/technical/testing.md). Preserve optimistic mutation versions, unsaved-change handling, localization, keyboard focus, and safe field errors.
