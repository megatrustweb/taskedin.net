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

The [visual editing guide](../../docs/technical/admin-dashboard.md#visual-editing-history) covers Undo, Redo and Article Body formatting. The shared history and focus helpers live under `src/features/editor-safety`. Each editor owns its draft and persistence adapter.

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

## System settings

At `/system/file-uploads`, review allowed formats and per-file limits in Upload rules, manage Image optimization and inspect Storage by format. Edits require `system.uploads.write` and apply to future uploads. Storage inspection requires `media.read` and starts on demand. Tab changes retain inspection results until refresh.

At `/system/security`, Server protection summarizes saved settings and server defaults. The account threshold counts failed attempts, while the source limit counts all sign-in requests over its rolling window. The panel distinguishes enrollment among active staff, the Secure cookie flag and CAPTCHA configuration for requests and quotes.

## Popups

The [Popups menu](../../docs/technical/admin-dashboard.md#popups) owns campaign editing, type defaults and leads. Use the existing visual editor to edit a default snapshot or a campaign independently.

## Pricing and quotes

The Pricing menu opens plans at `/pricing/plans`, a module list at `/pricing/modules` and the quote inbox. Create plans at `/pricing/plans/new` and edit existing records at `/pricing/plans/:id`. The live card preview supports both languages, monthly and yearly billing, and quote-only plans. An editor can add an editable bilingual copy of a catalog feature or write a custom entry. The module dialog supports Media Library images, gallery fallback icons and optional page or external destinations. A link to `/pricing/modules?edit=<id>` opens that dialog. The delete dialog checks current usage before removing a module. Deleting a plan preserves previous quote details. Comparison rows and plan columns are managed inside the Comparison Table block.

Staff use `/pricing/quote-requests` and `/pricing/quote-requests/:id` to review requests and confirm stage changes. These screens in `src/features/pricing-quotes` require `quotes.read` for viewing and `quotes.write` for stage changes. See [Pricing and quote requests](../../docs/technical/admin-dashboard.md#pricing-and-quote-requests) for stage transitions and version checks.

## Requests & Odoo

The sidebar groups four destinations. Each retains its own permissions. Service request workflow and delivery status are independent.

- **Service Requests** at `/forms/requests` requires `forms.read`. Open a request for details or use `forms.write` to change its workflow status. **Export CSV** also requires `forms.export`. The confirmation explains that the file includes all service requests regardless of inbox filters. It includes pricing quotes only with `quotes.read` and excludes synthetic tests and popup leads.
- **Request Types** at `/forms/request-types` requires `forms.read`. Staff with `forms.types.write` can maintain the bilingual options. Creating a type does not add it to Odoo routing.
- **Odoo Sync** at `/forms/odoo` requires `odoo.read`. Choose a status total to filter the paged log. Open `/forms/odoo?status=FAILED` to review failures. Only server-approved rows offer a retry to staff with `odoo.retry`. Confirm the destination mode before retrying. A queue receipt confirms acceptance for processing. Refresh to see the result.
- **Odoo Settings** at `/forms/odoo/settings` requires `odoo.read`. With `odoo.configure`, staff save routing, field mapping, duplicate windows and retry overrides together using the current version. Live changes require identity verification. In local simulation mode, **Run a simulation** creates one synthetic request from the saved settings. Technical support stays outside Odoo routing. Select **Popup leads** to include all contact campaigns or limit delivery to up to 100 selected campaigns.

The **Connection** tab opens directly at `/forms/odoo/settings?section=connection`. Separate permissions govern credential management (`odoo.credentials.manage`), connection checks (`odoo.connection.test`) and activation or pause (`odoo.activate`). The server controls available destinations and live eligibility. When the server permits new HTTPS destinations, approving one requires both credential and activation access, explicit consent and fresh credentials. Saved secret values never return to the browser.

The connection check reads the service identity and field metadata. **Create and verify a test lead** additionally writes a real CRM record with synthetic data. This action requires both check and activation permissions, a paused live connection, a successful check within 15 minutes, explicit confirmation and identity verification. If the response is lost, inspect the log before retrying. The same browser tab retains the request reference while the outcome is unknown. **Verify record** in the log lets staff with check access reconcile eligible records without creating another lead.

The **Duplicates & retries** tab opens at `/forms/odoo/settings?section=delivery`. By default, identical submissions within five minutes reuse the original receipt silently. Later matching requests within 24 hours update the repeat count and timestamp in the inbox and synchronization log. Both windows start at the original submission. Set either window to zero to disable it. Leave the maximum attempt count or initial delay blank to use the corresponding server default.

Previous `/odoo` links and `/forms/export` redirect to the corresponding controls. Opening a link never triggers a download, retry or activation.

## Article editing

Use the [Related Articles Block](../../docs/technical/admin-dashboard.md#editing-a-blog-article) for an automatic selection after Article Body. The generic section inspector manages the heading and fallback link label in both languages.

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
