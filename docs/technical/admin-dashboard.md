# Admin dashboard

The Admin is a staff-only Next.js application. Public visitors do not create accounts. It uses the same API and data model as the public renderer, with authenticated mutation endpoints and permission-aware navigation. Hiding a control is a usability measure; the backend makes the authorization decision.

## Modules

| Area                  | Responsibilities                                                                       | Main API permission families                                      |
| --------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Dashboard             | Permission-filtered operational overview, date range, release information              | Authenticated; data filtered by effective access                  |
| Pages                 | Page metadata, bilingual slugs, hierarchy, status, SEO, preview, and publication       | `pages.read/write/publish`                                        |
| Composition           | Section editing, addition, duplication, order, visibility, Template replace/append     | `page_builder.read/write`; mutations require `page_builder.write` |
| Blocks Library        | Code-registered Block catalogue and future-addition defaults                           | `blocks.read/write`                                               |
| Templates             | Ordered section presets, duplication, archival, dependency review                      | `templates.read/write`                                            |
| Popups                | Campaigns, type defaults, targeting, preview, activation and lead review               | `pages.read/write/publish` according to operation                 |
| Features and Blogs    | Separate lists, default templates, page-level taxonomy, and scheduled Blog publication | Pages plus Feature or Blog permissions                            |
| FAQ and Onboarding    | Items and categories in the FAQ Directory and Onboarding Library Blocks                | Pages permissions                                                 |
| Pricing               | Plans, modules, and comparison rows                                                    | `pricing.read`, `pricing.write`, `media.read` for image selection |
| Quote requests        | Submitted plans and requirements, contact details and stage changes                    | `forms.read`, `forms.write` for stage changes                     |
| Media                 | Uploads, localized metadata, folders, usages, image edits, deletion                    | `media.read/write`                                                |
| Forms                 | Request types, service requests, workflow statuses, CSV export                         | `forms.read/write`; inspect endpoint for export access            |
| Navigation and footer | Locale visibility, hierarchy, managed links, feature navigation metadata, ordering     | `navigation.read/write`                                           |
| Settings              | Site behavior, default language, Branding, managed external destinations               | `settings`, `branding`, `external_links` read/write families      |
| Administration        | Staff lifecycle, roles, permission catalogue, audit trail                              | `staff`, `roles`, `audit` families                                |
| Odoo                  | Local simulation, routing, field mapping, status and retries                           | `odoo.read`, `odoo.configure`, `odoo.retry`                       |
| Profile               | Own display name and password                                                          | Authenticated self-service                                        |

The library table, grid and section picker share layout families, source page types, localized names and descriptions. Searches accept previous names. Usage counts open the readable Pages or Templates with visibility details. Previewing a Block uses its original page purpose. Feature Guide previews show an independent illustrated reading section with a link to its saved V2 Template. The live single-section preview shows unsaved changes. Article previews supply sample reading time, category and tag only inside the preview. The article editor manages the actual metadata.

The Blocks Library route is `/pages/blocks`. There is no `/pages/widgets` page, redirect, alias, or CRUD surface. Database types such as `WidgetDefinition` and `PageWidget` are technical vocabulary, not a separate Admin library.

## Popups

The Popups menu sits between Blogs and Pricing. Its children are All Popups (`/popups`), Add New Popup (`/popups/new`), Popup Types (`/popups/types`) and Popup Leads (`/popups/leads`). Campaign details use `/popups/:id` and previews append `/preview`. Previous links under `/pages/popups` and `/forms/popup-leads` redirect with their path suffix and query intact. Leads retain their separate Forms read and write permissions.

Offer and Contact form are fixed types. Staff with Pages write access can save bilingual defaults from the type table. Each type stores one versioned snapshot. Choosing a type in a new editor loads its current defaults. Changing type resets type-specific fields, so select the type before entering custom data. Saving defaults leaves existing campaigns, public revisions and dismissals intact. Missing Media or External Links read access restricts the corresponding picker and preview without blocking edits to other fields. Saved references survive those edits. A saved campaign's type stays fixed.

Choose a delay from 0 to 60 seconds, halfway through the scrollable range, near the end (90%), or a custom whole percentage from 1 to 100. An overlap warning identifies other active campaigns. Saving and activating remain available subject to permissions and normal content validation. See [public scheduling](public-website.md#popup-scheduling) for simultaneous events.

## Authentication and session lifecycle

`/login` authenticates an active staff record and receives an HTTP-only session cookie. The browser client uses same-origin `/api/v1` requests. Session state is refreshed from the API and coordinated across tabs. Logging out revokes the current session; disabled/archived accounts and changed session versions lose access on subsequent checks.

The profile flow supports optimistic display-name updates and password changes. Password reset is an expiring one-time flow with server-side token hashing, delivery configuration, source/account limits, and generic responses. See [Security](security.md).

## Roles and staff policy

Each staff account has exactly one Role. A Role receives an explicit set of known permission keys. The catalogue includes dependencies; the backend rejects incomplete selections. The system `super_admin` Role is synchronized to the active catalogue and its full permissions are locked. `content_editor` is also a system Role; its configured permissions remain meaningful data rather than a hardcoded authorization bypass.

Only a Super Admin can assign the Super Admin Role, change a system Role, or change another Super Admin's status. Other staff cannot grant permissions outside their own effective set. Staff and Role changes load the actor's current access inside domain operations, in addition to controller guards. Safeguards protect the last active Super Admin and prevent self-disable/self-archive.

Staff lifecycle transitions are:

```mermaid
stateDiagram-v2
    ACTIVE --> DISABLED: Disable
    DISABLED --> ACTIVE: Enable
    ACTIVE --> ARCHIVED: Archive
    DISABLED --> ARCHIVED: Archive
    ARCHIVED --> DISABLED: Restore
```

Restoring an account does not immediately enable it. Archived staff must be restored before editing. Role deletion uses a dependency preview and requires a valid reassignment path for affected staff; system-role constraints still apply.

## Authoring behavior

Bilingual values use a visible Arabic/English selector while preserving separate stored values. Switching the selector must not translate, discard, or overwrite the other locale. Text editors provide bounded formatting and safe links; structured fields use presentation-aware controls.

Both languages in a table cell align to the start of the Admin interface. Slugs and technical identifiers use inline bidirectional isolation to preserve their character order.

Page, Template, Block, popup, staff, Role, Navigation Item, and Footer Section operations carry optimistic versions where their DTO requires them. A stale editor must refresh and reconcile a conflict rather than silently overwrite newer data. Keep mutation status, validation issues, unsaved-change protection, loading, empty, and error states consistent across modules.

### Background controls

Open a section in the visual editor and choose **Style**. Select **Solid**, **Linear**, or **Radial** for a custom fill. The color picker, hex input and swatches work on solid colors, gradient stops and individual decoration layers. Linear gradients have an angle. Radial gradients have horizontal and vertical center controls. Add, remove, move or reverse two to five stops. The initial editing values come from the Block's design and, for Feature Detail sections, its layout.

**Choose decorations** opens the pattern gallery. Combine up to four distinct effects. The last layer appears on top. Expand a layer to change its color, opacity, scale or motion. **Clear all** hides decorations, including the original artwork. Resetting decorations restores that artwork. Resetting the fill independently restores the theme and Block colors. Verify contrast in both appearance modes before saving.

The copy and paste icons transfer fills and decorations separately between sections of the same open composition. The temporary copies are cleared on leaving the editor. **Save Page** saves changed Page details and all edited sections, including their styles, in both languages. When the header scrolls away, the same action appears below the section list or inspector. To change future additions, edit the corresponding Block default in the Blocks Library.

When a section fails to save, the editor reports the number of sections saved and opens the affected section. Unsaved edits remain in the current tab. Correct the highlighted fields and use **Save Page** again. On a version conflict, copy the outstanding edits before reloading to compare with the latest saved content. Publication, schedules, editorial settings and collection records still have separate actions.

### Features, Blogs, FAQs, and Onboarding

**Pages** lists general routed pages and includes the Features and Blogs index pages. **Features** and **Blogs** appear immediately after Pages in the sidebar. Each has its own routes, list, creation screen, and taxonomy managers at `/features` or `/blogs`. New Features require one category. Blog editors can choose an optional category and multiple tags and maintain the listing text, cover, author, reading time, and featured order. The Page editor owns the article composition, titles, slugs, and search metadata.

All Features displays and filters by category. All Blogs displays and filters by category and tag, and both filters can be applied together. Selecting a category or tag in a table row applies that filter, keeps the other filters, and returns to page one. Template and Parent columns and filters are available on All Pages. Editorial filters are preserved in the list URL and apply across all result pages.

New Features author display names, short summaries, a feature image, an icon image, category, and index visibility beside Basic information on wide forms. Each display name follows its Page title until an editor enters an override. Search metadata and Social sharing share a row when the form has room and stack on narrower layouts. Linked feature cards in Blocks draw their content from Feature details.

The Feature Categories, Blog Categories, and Blog Tags managers use the All Pages table and filter layout. Each name and slug cell displays both translations, with the interface language first. Search matches either language, the usage filter shows linked or unused records, and sorting by name or slug uses the interface language. Clicking a usage count opens the corresponding editorial list with the category or tag applied. Add and Edit open the same bilingual form dialog. The deletion dialog lists linked features or posts, with their titles, publication statuses, and editor links when available. Only unused records can be confirmed for deletion.

A draft Blog editor accepts a future publication time in the browser's displayed time zone. Staff with Pages and Blog publish access can set, revise, or cancel the schedule there. The draft stays private until the API publishes the Page and article together. Existing unlinked draft Pages can establish their article record by saving Blog settings.

### Editing a Blog article

Open **Blogs → All Blogs**, select the article and save its category, tags, excerpt, author, reading times and cover in Blog settings. The header uses the saved defaults. Edit **Blog Post Hero** to customize the header title, formatted introduction or image independently. Clear an override to return to the linked value.

In **Blog Post Content**, select a language, place the cursor in the article and choose **Insert image**. Select an image from the Media Library, enter its alternative text and optional caption, then edit the following text. Repeat in the second language as needed. Use Heading and Subheading for the automatic table of contents. Adjust the reader labels or turn off the contents, copy control and tags in the section settings. Inspect both previews before selecting **Save Page**. A rejected reference needs a valid library image. For a version conflict, keep the draft and compare against the latest saved section before trying again.

Open the published FAQ or Onboarding Page in Pages, edit its **FAQ Directory** or **Onboarding Library** Block, and use the item and category controls. These dialogs edit the existing collection records. FAQ changes continue to honor the Home visibility flag. Successful edits refresh the Page preview.

### Pricing and quote requests

Open **Pricing** and select one of the three catalog tables. Search matches either language. Append `/new` to create an item or `/:id` to edit an existing item. Updates carry the original `updatedAt` value. A conflict leaves the draft open for reconciliation.

| List                        | Filters                             | Editing behavior                                                                                                                                                                        |
| --------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/pricing/plans`            | Pricing type and publication status | Edit bilingual card text, features, limits, included modules, display order and the most popular flag. Archive a plan through its status.                                               |
| `/pricing/modules`          | In use or unused                    | Choose an image from the Media Library or remove its reference. The deletion dialog links to plans that still use the module. Deleting an unused module keeps its image in the library. |
| `/pricing/comparison-table` | Group                               | Set the group, row order, labels, tooltips and a typed cell per stable plan key. Missing and zero are distinct values. Confirm deletion to remove the row and all its cells.            |

**Request a quote** (`REQUEST_QUOTE`) is the default for existing and new plans. It hides both billing periods on Home and Pricing. The editor omits monetary fields from quote saves so that switching back restores previously saved prices. Set optional bilingual headings, descriptions and button labels. Blank fields use the localized defaults shown in the card preview. The default request type resolves to `pricing_quote`. An editor can instead choose an active request type and can enable a second trial button with a managed external link.

**Fixed price** (`FIXED`) and **Starting from** (`STARTING_FROM`) require a monthly price, full yearly total and three-letter currency to publish. Zero is valid. Each original price is optional and must equal or exceed the corresponding current price. The yearly preview shows the monthly equivalent and annual total. Review both languages before publishing. The catalog supports up to three published plans.

Open `/pricing/quote-requests` to search requests and filter them by plan and stage. The detail page at `/pricing/quote-requests/:id` shows the submitted plan and module names, team size, message, contact information and synchronization status. A stage change requires confirmation and the current quote version. It records the change in the activity log without messaging the customer. Reload a stale request before retrying.

| Current stage  | Allowed next stages             |
| -------------- | ------------------------------- |
| New            | In review, Contacted, Lost      |
| In review      | Contacted, Quotation sent, Lost |
| Contacted      | In review, Quotation sent, Lost |
| Quotation sent | Contacted, Won, Lost            |
| Won or Lost    | In review                       |

The [shared stage definitions](../../packages/shared-types-validation/src/quote-stages.ts) drive both the selector and server validation.

### Odoo simulation

Open `/odoo` with `odoo.read` to see the saved routes, simulation availability and totals. The status counts include historical records and requests that remain in the CMS. A `SIM-` receipt identifies a successful local test. There is no external activation or credentials editor.

1. With `odoo.configure` and read access, open `/odoo/settings`. Select sales inquiries, demo requests, pricing quotes or general inquiries. Enable simulation only in an [eligible local environment](configuration.md#odoo) and save. Technical support and popup leads remain separate.
2. In `/odoo/field-mapping`, choose `phone` or `mobile` and whether to include company, city and country. Both screens edit one versioned policy. Resolve conflicts by reviewing the latest settings before saving again. Mapping changes apply to future requests.
3. Return to Settings and run a test after saving. The server creates a synthetic request using the first saved route. Keep the log ID and refresh `/odoo/logs` to check its outcome. This test stays outside the normal Forms lists, CSV and request counts.
4. Review `/odoo/failed-queue` with read access. Confirm a retry only for an eligible failed simulation and with `odoo.retry`. Successful, historical and uncertain records cannot be replayed. See [recovery guidance](operations.md#odoo-simulation-recovery).

### Header and footer

Each table at `/site/header` and `/site/footer` represents one shared site element. Open the **Main header** or **Main footer** row to edit it at the corresponding `/main` route. Users with `navigation.read` can inspect these views. The tables have no create or delete action. Legacy language and item URLs select the corresponding language or item in the shared workflow. Legacy creation URLs return to the table.

The header editor manages bilingual labels, parent and destination, visibility, badges, presentation, mega-menu image and columns. A Feature in a mega menu takes its icon from its Feature record. The announcement, mobile label and actions use the existing Branding settings and their separate read/write permissions. Leave either announcement field empty to hide it for that language. Staff with Branding access alone retain their controls in Branding.

The footer editor combines the existing footer and policy bar without merging stored records. Its structured controls cover navigation and policy groups, links, contact details, social and platform destinations, icons, and the company profile. The two languages remain independent. Unsupported legacy documents remain intact.

The editor posts a structured draft to the trusted public preview origin. The iframe renders only the selected site element, using the real public components. Links cannot navigate the preview. Switching viewport, language or appearance does not save. **Save changes** writes changed records with their current versions, then any complete sibling reorders and the changed header settings. Each API mutation is transactional. A conflict can leave earlier successful records saved. The editor keeps pending changes and reports partial completion so a retry only submits outstanding changes.

Public preview is a distinct boundary from publication. The authenticated API supplies preview data; the public application renders the preview through a constrained message/state protocol. Publishing still performs server validation. A successful preview does not publish content or authorize bypassing schema checks.

The Visual Section editor, protected standalone previews, Block thumbnails and popup editor use the renderer origin selected by the [document security policy](security.md). Editing the canonical website URL does not redirect drafts to a new renderer. The composition and popup editors wait up to 15 seconds for a verified readiness message. Retry reloads just the preview, preserving the open draft. The preview language can differ from the Admin language. The section frame sits above the rendered section and below its action toolbar, which follows the Admin direction.

About, Features, and Onboarding presentation settings belong in the generic section editor. Collection controls use the shared forms and Media Library.

## Accessibility and appearance

The Admin has independently managed language, direction, and appearance preferences. Verify Arabic and English layouts, keyboard order, focus return, accessible field errors, tables, dialogs, zoom, and reduced motion. The public preference cookie and public dark palette are separate contracts.

Relevant source: [application routes](../../apps/admin-dashboard/src/app), [sidebar configuration](../../apps/admin-dashboard/src/components/sidebar-config.ts), [permission catalogue](../../packages/shared-types-validation/src/admin-permissions.ts), [grant policy](../../apps/backend-api/src/common/authorization/grant-policy.ts), and [staff policy](../../apps/backend-api/src/staff/staff-policy.ts).
