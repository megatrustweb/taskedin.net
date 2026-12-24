# Admin dashboard

The Admin is a staff-only Next.js application. Public visitors do not create accounts. It uses the same API and data model as the public renderer, with authenticated mutation endpoints and permission-aware navigation. Hiding a control is a usability measure; the backend makes the authorization decision.

For the [1.1.0 upgrade](upgrade-1.1.md), compare published Pages and Templates independently and verify effective staff permissions on the target.

## Modules

| Area                  | Responsibilities                                                                       | Main API permission families                                                   |
| --------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Dashboard             | Permission-filtered operational overview, date range, release information              | Authenticated; data filtered by effective access                               |
| Pages                 | Page metadata, bilingual slugs, hierarchy, status, SEO, preview, and publication       | `pages.read/write/publish`                                                     |
| Composition           | Section editing, addition, duplication, order, visibility, Template replace/append     | `page_builder.read/write`; mutations require `page_builder.write`              |
| Blocks Library        | Code-registered Block catalogue and future-addition defaults                           | `blocks.read/write`                                                            |
| Templates             | Ordered section presets, duplication, archival, dependency review                      | `templates.read/write`                                                         |
| Popups                | Campaigns, type defaults, targeting, preview, activation and lead review               | `popups.read/write/publish` and separate `popup_leads.read/write`              |
| Features and Blogs    | Separate lists, default templates, page-level taxonomy, and blog post publication time | Pages plus Feature or Blog permissions                                         |
| FAQ and Onboarding    | Items and categories in the FAQ Directory and Onboarding Library Blocks                | Pages permissions                                                              |
| Pricing               | Plans, module dialogs and quote requests                                               | `pricing.read`, `pricing.write`, `media.read` for image selection              |
| Quote requests        | Submitted plans and requirements, contact details and stage changes                    | `quotes.read`, `quotes.write` for stage changes                                |
| Media                 | Uploads, localized metadata, folders, usages, image edits, deletion                    | `media.read/write`                                                             |
| Forms                 | Request types, service requests, status changes and CSV export                         | `forms.read`, `forms.write`, `forms.types.write`, `forms.export`               |
| Navigation and footer | Locale visibility, hierarchy, managed links, feature navigation metadata, ordering     | `navigation.read/write`                                                        |
| Settings              | Site behavior, default language, Branding, managed external destinations               | `settings`, `branding`, `external_links` read/write families                   |
| Administration        | Staff lifecycle, roles, permission catalogue, audit trail                              | `staff`, `roles`, `audit` families                                             |
| Odoo in Forms         | Monitoring, retries, connection, routing and mapping                                   | `odoo.read` and [operation permissions](administration.md#authorization-model) |
| Email settings        | SMTP provider, sending policy and account-only test                                    | `system.read` and [email permissions](system-security-mail.md)                 |
| Profile               | Own display name and password                                                          | Authenticated self-service                                                     |

The library table, grid and section picker share layout families, source page types, localized names and descriptions. Searches accept previous names. Usage counts open the readable Pages or Templates with visibility details. Previewing a Block uses its original page purpose. Feature Guide previews show an independent illustrated reading section with a link to its saved V2 Template. The live single-section preview shows unsaved changes. Article previews supply sample reading time, category and tag only inside the preview. The article editor manages the actual metadata.

Footer groups support bilingual search across navigation destinations, managed links and manual addresses. Hidden destinations remain identifiable when revisiting an existing selection. Company profile and contact information retain their saved data outside this editing surface.

The Blocks Library route is `/pages/blocks`. There is no `/pages/widgets` page, redirect, alias, or CRUD surface. Database types such as `WidgetDefinition` and `PageWidget` are technical vocabulary, not a separate Admin library.

## Popups

In an Offer popup the Content tab contains the localized visual and benefits. Each collapsible benefit supports a gallery icon with color, a shared image or separate images per locale. Drag rows or use the movement arrows. Empty rows are preview placeholders. Saved campaigns must pass the normal readiness and media checks.

Offer media uses a single picker. Choose Shared to use one file, or choose EN or AR to set a language override. An empty override uses the shared image. Returning to Shared promotes the selected file and clears both overrides.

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

### Section preview and languages

In Pages, Templates and Block defaults, changing the preview language also selects that language in the section inspector. This includes button labels, nested fields, Article Body and Custom Code. Switching one field remains possible. The next preview language change or history step with a language selection updates the inspector again. Neither control translates content or changes the Admin interface language.

Use **Responsive** to match the browser window. Enter a width and height in CSS pixels and press Enter or leave the input to apply a custom size. Press Escape to cancel an unfinished entry. Choose **Responsive** again to resume following the window. Width ranges from 320 to 3840 and height from 240 to 3840. The preview lays out at that width before scaling to fit the editor. The full page stays scrollable, and viewport-dependent interactions use the selected height. **Wide** matches windows at least 1600 pixels wide and simulates 1728 × 960 on smaller screens. Compare the same language, content and viewport when checking public heading wraps.

Section titles support multiple lines. Description fields use the formatting toolbar for emphasis, lists and safe links. Existing plain text remains valid. Policy fields retain their existing restrictions on raw HTML.

Editors with unsaved changes ask for confirmation before leaving through an in-app link or an interceptable history or reload action. **Keep editing** preserves the draft. The same dialog handles F5 and Ctrl/Cmd+R when the browser delivers the shortcut to the editor. Closing a tab or using a browser action that cannot be intercepted can still trigger the browser’s built-in warning.

The Wide Device View preview uses its own scroll area when the animated Scroll Mask is available. Scroll inside the preview to uncover the artwork and scroll back to see its initial cover. Reduced motion and library thumbnails show the artwork directly.

Media selection copies the library's bilingual alt text and captions to `config.mediaText`. The same file shares one copy within that section. Edit it in **Media text for this section** without changing the library or other sections. Removing the last reference releases that copy. The selection and its text share one history operation. Article and guide figures keep their own text per position and language.

### Visual editing history

The visual editors for Pages, Templates, Block defaults, the site header, the footer and popups share Undo and Redo. Use the toolbar, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl+Y while focus is in the editor. Local dialogs and temporary link inputs keep their own editing controls. The next action appears in the button tooltip. The editor announces each completed action and returns to the relevant section, tab, language and field when available. It restores text selection and opens collapsed cards. If a row no longer exists, focus returns to its group when possible.

Each mounted editor retains up to 100 steps in memory. Continuous typing in one field within 750 ms is grouped. Formatting, pasting and structural actions are separate steps. Editing after Undo clears Redo. Changing owner or reloading discards this history. It contains references to immutable draft values and selection positions. There is no browser storage or server history log of draft text.

Restored content follows the usual Save workflow, including changes undone after a save. The Page and Template visual editors stage visibility and structural changes until an explicit save. A failed replay leaves the step available. See the [composition mutation protocol](page-builder.md#mutation-protocol). Publishing, uploading assets, editing separate collection records and changing metadata outside the visual editor remain independent operations.

### Article Body

Choose **Edit in full screen** on any Article Body or Feature Guide text field to edit the entire document. The fixed header keeps one formatting toolbar for the active text field, the language selector and the existing Undo and Redo buttons. Selecting a continuation after a media row changes the toolbar target. Collapsing that row disables its formatting controls. The text and rows share one scrollable area. Close the window with **Exit full screen** or Escape. Close an open link editor, row confirmation or media picker first. Switching layouts keeps the draft, the current language and the visual editor history. Saving and publishing still use the parent editor.

The introduction and the text after each media row are visual textboxes. The toolbar supports paragraphs, two heading levels, inline emphasis, lists, notes, safe links, a table template and clearing inline formatting. Ctrl/Cmd+K opens the link editor. Word counts apply to the current field. The media picker uses the saved caret and preserves formatting on each side of the selection. Compound blocks such as lists and tables stay together.

Only supported elements and attributes are reconstructed from stored markup and pasted content. Photos and videos remain structured Media Library references. If a browser cannot execute a formatting command, the editor displays a localized notice.

Choose **Insert image or video** at the cursor. The picker groups files in selection order, up to four per row. Use **Add to row** for another column or **New row below** to keep consecutive rows together. Move individual files with the arrows or drag a whole row. Removing a row preserves the following text. Alternative labels and captions belong to their own language. Copying a file to the other language changes only its reference.

### Article settings

On both creation and edit, the article details and blog listing panel comes first in reading order. Blog categories and tags occupy a second panel beside it when the container is at least 720 px wide. Search category names and tags in either language, review selected tags and remove them individually. Creating a post saves both panels with the new Page in one transaction. Subsequent edits share the settings draft, save request, version and permission checks. The cover image hint uses the same recommended 1200 × 900 size in both languages.

### Localized fields

Bilingual values use a visible Arabic/English selector while preserving separate stored values. Switching the selector must not translate, discard, or overwrite the other locale. Text editors provide bounded formatting and safe links; structured fields use presentation-aware controls.

Both languages in a table cell align to the start of the Admin interface. Slugs and technical identifiers use inline bidirectional isolation to preserve their character order.

Page, Template, Block, popup, staff, Role, Navigation Item, and Footer Section operations carry optimistic versions where their DTO requires them. A stale editor must refresh and reconcile a conflict rather than silently overwrite newer data. Keep mutation status, validation issues, unsaved-change protection, loading, empty, and error states consistent across modules.

Use Enter in section titles and descriptions for a deliberate line break. Shorter screens can still wrap each line. Side Actions and Centered Banner accept a light support note and up to three icon labels beneath the actions.

### Section actions

Each action groups its bilingual label with its destination. Choose a Page, a path, or an External Link where supported. **Manual** comes first in the External Link list. When a destination requires a managed link, staff with External Links write access can enter a URL, review the labels and link type, then choose **Create and select**. This immediately adds an active link for both languages to the shared library and refreshes the preview. Save the section separately to keep its selection. Undoing or discarding section changes keeps the new library entry. Fields that support direct HTTP addresses allow manual entry in the path field.

### Background controls

Open a color swatch to reveal RGB sliders, a hex input, the color chooser and presets. Section colors, saved Branding presets and standard swatches share the same picker. Gradient presets appear inside the corresponding picker. Changes participate in the visual editor's Undo and Redo history.

Open a section in the visual editor and choose **Style**. Select **Solid**, **Linear**, or **Radial** for a custom fill. The color picker, hex input and swatches work on solid colors, gradient stops and individual decoration layers. Linear gradients have an angle. Radial gradients have horizontal and vertical center controls. Add, remove, move or reverse two to five stops. The initial editing values come from the Block's design and, for Feature Detail sections, its layout.

**Choose decorations** opens the pattern gallery. Combine up to four distinct effects. The last layer appears on top. Expand a layer to change its color, opacity, scale or motion. **Clear all** hides decorations, including the original artwork. Resetting decorations restores that artwork. Resetting the fill independently restores the theme and Block colors. Verify contrast in both appearance modes before saving.

The copy and paste icons transfer fills and decorations separately between sections of the same open composition. The temporary copies are cleared on leaving the editor. **Save Page** saves changed Page details and all edited sections, including their styles, in both languages. When the header scrolls away, the same action appears below the section list or inspector. To change future additions, edit the corresponding Block default in the Blocks Library.

Use **Save as draft** to retain changes without publishing. A saved draft reopens in the editor and has an unpublished notice. **Save and publish** applies the current document after validation. Correct any highlighted errors before retrying. An explicit confirmation is required to discard a saved working copy. Separate actions still manage schedules and collection records. Hover or focus a question mark to read a field hint. Managed text fields with rotation or highlight markup also offer an interactive example.

### Features, Blogs, FAQs, and Onboarding

**Pages** lists general routed pages and includes the Features and Blogs index pages. **Features** and **Blogs** appear immediately after Pages in the sidebar. Each has its own routes, list, creation screen, and taxonomy managers at `/features` or `/blogs`. New Features require one category. Blog editors can choose an optional category and multiple tags and maintain the listing text, cover, author, reading time, and featured order. The Page editor owns the article composition, titles, slugs, and search metadata.

All Features filters by category. All Blogs filters by category and tag. Both lists also offer source templates used across all matching results. Template options respect the other active filters and include archived sources with existing references. Selecting another template, category or tag preserves the remaining filters and returns to page one. The URL retains the selected filters. All Pages also offers the parent filter.

Page data, Basic information, Search metadata, Social sharing and editorial panels collapse independently and retain draft inputs. Feature details sit beside the metadata column on wide creation and edit screens. Each display name follows its Page title until an editor enters an override. Choose an icon image or a gallery symbol. Selecting a gallery symbol clears the image override. Linked cards in Blocks and navigation read the saved Feature icon. The Page save actions include Feature details and Blog listing fields.

On creation, the original Feature templates appear first. Staff with template read and page builder write access may also use any other active template. Its sections are copied once. The new page remains a Feature beneath the Features index.

The Feature Categories, Blog Categories, and Blog Tags managers use the All Pages table and filter layout. Each name and slug cell displays both translations, with the interface language first. Search matches either language, the usage filter shows linked or unused records, and sorting by name or slug uses the interface language. Clicking a usage count opens the corresponding editorial list with the category or tag applied. Add and Edit open the same bilingual form dialog. The deletion dialog lists linked features or posts, with their titles, publication statuses, and editor links when available. Only unused records can be confirmed for deletion.

When creating or editing an article, use **Publication date and time** to choose a past minute in the displayed browser time zone. Leave a new date blank to use the actual publication time. The editor converts changes to UTC for `publishedAt` and omits unchanged dates to preserve the original timestamp. It rejects future dates and local times skipped by daylight saving. Saving a draft keeps the change private. Publishing applies the selected date along with the article.

The article editor offers no scheduling or rescheduling action. For a previously scheduled draft, staff with both Pages and Blog publish access can still review and cancel its schedule. Existing unlinked draft Pages can establish their article record by saving Blog settings.

Featured Article places its count (0–6) under Content. Autoplay and looping start enabled, with a 3,500 ms interval. Article Grid can disable category filtering independently of search and tags. Article Cover reads its default title, introduction and cover from the current article. Clear an override to resume using that source.

### Editing a Blog article

Open **Blogs → All Blogs**, select the article and save its category, tags, excerpt, author, reading times and cover in Blog settings. The header uses the saved defaults. Edit **Blog Post Hero** to customize the header title, formatted introduction or image independently. Clear an override to return to the linked value.

In **Article Body**, select a language and use the [media and formatting controls](#article-body). Use Heading and Subheading for the automatic table of contents. Adjust the reader labels or turn off the contents, copy control and tags in the section settings. Inspect both previews before selecting **Save Page**. A rejected reference needs a supported public file. For a version conflict, keep the draft and compare against the latest saved section before trying again.

Place **Related Articles** after **Article Body**. Edit its title and fallback link label in each language. A post's own action label takes precedence. The live cards follow the [published category and tags](public-website.md#blog-post-v2). The editor can show sample published cards while you work. Edit the Blog Post Template for new articles and add the Block directly to older articles that need it.

Open the published FAQ or Onboarding Page in Pages, edit its **FAQ Directory** or **Onboarding Library** Block, and use the item and category controls. These dialogs edit the existing collection records. FAQ changes continue to honor the Home visibility flag. Successful edits refresh the Page preview.

### Pricing and quote requests

Open **Pricing** to manage plans and modules. Search accepts names in either language. Updates carry the original `updatedAt` value. A conflict leaves the draft open for reconciliation.

- **Plans** at `/pricing/plans` supports filtering by pricing type and publication status. Use `/pricing/plans/new` or open a saved plan. Select a Feature to copy its localized names and artwork or enter a feature manually. Override the image or icon in the plan. Every pricing type supports an optional link below the main action with a managed destination and editable labels. Check the card preview before saving. A saved plan can be archived or permanently deleted after confirmation. Existing quote snapshots remain available.
- **Plan Modules** at `/pricing/modules` opens a dialog for adding or editing. Select a gallery icon or image and optionally link to a CMS page or an HTTP(S) destination. Before deletion, inspect affected plans and comparison groups in pages, templates and block defaults. Confirmation removes the plan links and hides affected groups. The section owner can later select another module or use a manual heading. A change in usage requires a new confirmation.
- **Plan Offers** and **Modular Plans** each have a plan selector in the section Content tab. All published plans appear by default, including later additions. Use checkboxes to control visibility and drag rows to override ordering in this section. Comparison Table uses the same plan controls. Each section can also hide features, limits or modules.
- **Comparison Table** is edited in the section Content tab. Search modules and features or choose manual entry to select a custom icon. An incomplete row stays out of the preview until it has content. Pick a module heading or type one, copy a Feature label or enter one, and set each plan cell to included, unavailable, unspecified, number with optional suffix or localized text. Zero is a value. Reorder or hide groups and rows. Columns inherit their plan name and action unless overridden. Removing a column from view keeps its saved values. Existing tables show the previous rows until the first group or row edit creates the local copy. Saving an empty group list explicitly clears that section. Changes to block defaults apply only to future additions.

**Request a quote** (`REQUEST_QUOTE`) is the default for existing and new plans. It hides both billing periods on Home and Pricing. The editor omits monetary fields from quote saves so that switching back restores previously saved prices. Set optional bilingual headings, descriptions and button labels. Blank fields use the localized defaults shown in the card preview. The default request type resolves to `pricing_quote`. An editor can also choose an active request type.

**Show the 14-day free trial link on this plan** controls the text action below the primary button on both Home and Pricing. New plans start with it selected. Clear it and save to hide the link on just that plan. The preview reflects the change immediately. Edit **Free trial link text** independently in each language. A blank translation uses the default trial text for that language. Quote plans let you choose a managed trial destination. Priced plans use `free_trial` for the trial and a separate primary button. Choose **Open the Contact page for purchase enquiries** to direct that button to the localized contact form, or choose a managed external destination. A duplicate destination only appears once.

**Fixed price** (`FIXED`) and **Starting from** (`STARTING_FROM`) require a monthly price, full yearly total and three-letter currency to publish. Zero is valid. Each original price is optional and must equal or exceed the corresponding current price. The yearly preview shows the monthly equivalent and annual total. Review both languages before publishing. The catalog supports up to five published plans at once. Drafts do not count toward this limit. To publish a sixth plan, unpublish one of the five first.

Open `/pricing/quote-requests` to search requests and filter them by plan and stage. The detail page at `/pricing/quote-requests/:id` shows the submitted plan and module names, team size, message, contact information and synchronization status. A stage change requires confirmation and the current quote version. It records the change in the activity log without messaging the customer. Reload a stale request before retrying.

| Current stage  | Allowed next stages             |
| -------------- | ------------------------------- |
| New            | In review, Contacted, Lost      |
| In review      | Contacted, Quotation sent, Lost |
| Contacted      | In review, Quotation sent, Lost |
| Quotation sent | Contacted, Won, Lost            |
| Won or Lost    | In review                       |

The [shared stage definitions](../../packages/shared-types-validation/src/quote-stages.ts) drive both the selector and server validation.

### Odoo in Forms

Open `/forms/odoo` with `odoo.read` for the routing summary, totals and log. Filter by status or open `/forms/odoo?status=FAILED` for failures. Historical and CMS-only records can appear in the counts. Confirm eligible retries with `odoo.retry`. Successful, historical and uncertain results cannot be replayed. See [recovery](operations.md#odoo-recovery).

Use `/forms/odoo/settings` for both the connection and the routing policy. The two records have independent versions. Reload a stale edit before saving again.

1. With `odoo.configure`, select sales inquiries, demo requests, pricing quotes or general inquiries. Choose `phone` or `mobile` and whether to include company, city and country. Mappings apply to future requests. Technical support stays in Forms. Opt into popup leads separately and choose all contact campaigns or an explicit selection. Configure the short duplicate and longer repeat windows and optional retry limits.
2. For local verification, enable [simulation](configuration.md#odoo) and save a route. Run the synthetic test and review the returned log ID. The fixture uses the first selected route, stays out of Forms counts and CSV, and receives a `SIM-` receipt on success.
3. In a separately approved provider environment, `odoo.credentials.manage` permits selecting an approved origin and saving the database, service login credentials or access and refresh tokens. Secret fields are write-only. Pause delivery before changing the connection.
4. With `odoo.connection.test`, check the saved identity and CRM fields. Issuing tokens from the saved login or refreshing the saved token pair also requires credential management. These actions contact the approved provider and do not create a lead. A successful check does not establish provider acceptance of lead creation.
5. Only `odoo.activate` permits activating or pausing external delivery. Activation requires the live runtime, a verified profile, a recent successful check, at least one route and compatible fields. Turn simulation off first. Leave deployed environments inactive until external delivery is approved. See the [API contract](api-reference.md#odoo-api).

To exercise a real create while delivery is paused, use the trial control after a successful check. This sends one synthetic lead and immediately reads it back. It requires both test and activation permissions. A new trial is a new external write. Use the log's verification action to check an existing receipt without creating another lead. The API never returns provider credentials.

CSV export is an action in `/forms/requests`. It requires `forms.read` and `forms.export`. Quote rows also require `quotes.read`. Earlier export and Odoo bookmarks redirect to their corresponding Forms views.

### Header and footer

At `/site/header/main`, staff can add or remove items in the draft. Removing a parent promotes its children to the previous parent. Undo and Redo apply until the deletion is saved. Saving clears deleted IDs from history. The API keeps destinations referenced by the footer out of the header, so existing footer links keep working. In **Header settings**, use the color picker to override the announcement foreground and background independently. Reset either field to restore its theme color.

At `/site/footer/main`, **Floating contact menu** sits beside **Social links**. Each language owns its title, visibility and up to 13 channels. Expand a channel to change its tooltip, destination or icon. Keep the original destination or choose a navigation item, managed link or manual URL. Select automatic branding, the icon gallery or a Media Library image. Adding, editing or removing individual channels gives the menu its own list without changing the footer. The preview omits incomplete rows while the editor requires a complete draft before saving. Reset restores the original channels, visibility and order and retains the menu title. Changes use the usual undo, redo and versioned footer save workflow.

Use [BidiUrl](../../apps/admin-dashboard/src/components/bidi-isolate.tsx) for visible internationalized paths in the dashboard. It isolates individual path segments from separators so the parent stays first. The underlying URL, copied text and routing data remain unchanged. The browser controls its address bar separately.

Each table at `/site/header` and `/site/footer` represents one shared site element. Open the **Main header** or **Main footer** row to edit it at the corresponding `/main` route. Users with `navigation.read` can inspect these views. The tables have no create or delete action. Legacy language and item URLs select the corresponding language or item in the shared workflow. Legacy creation URLs return to the table.

**Menu items** supports search across both authored languages. Expand a branch to reorder its children. Drag a handle or use its up and down buttons to change the order within that menu. Clear the search to resume reordering. Edit the parent field to move an entry to another menu. **Appearance and media** controls the badge, presentation, images and column count. A Feature in a mega menu takes its icon from its Feature record. **Buttons** exposes up to six collapsible actions and the shared button style gallery. Each action has one destination, independent localized labels and visibility, and an optional design override. Resetting the design restores the current emphasis and preserves the destination. Changes and reordering take effect in the preview before saving. **Header settings** contains the announcement and mobile label. Both tabs use the existing Branding settings and their separate read/write permissions. Leave either announcement field empty to hide it for that language. Staff with Branding access alone retain their controls in Branding.

The footer editor combines the existing footer and policy bar without merging stored records. Navigation and policy links support bilingual navigation search, managed links, and manual root-relative or HTTP(S) URLs. Only external URLs offer a new-tab option. Social and platform links and their icons remain editable. Contact details and the company profile are retained for public rendering without exposing those controls in the editor. The two languages remain independent. Unsupported legacy documents remain intact.

The editor posts a structured draft to the trusted public preview origin. The iframe renders only the selected site element, using the real public components. Links cannot navigate the preview. Switching viewport, language or appearance does not save. **Save changes** writes changed records with their current versions, then any complete sibling reorders and the changed header settings. Each API mutation is transactional. A conflict can leave earlier successful records saved. The editor keeps pending changes and reports partial completion so a retry only submits outstanding changes.

Public preview is a distinct boundary from publication. The authenticated API supplies preview data; the public application renders the preview through a constrained message/state protocol. Publishing still performs server validation. A successful preview does not publish content or authorize bypassing schema checks.

The Visual Section editor, protected standalone previews, Block thumbnails and popup editor use the renderer origin selected by the [document security policy](security.md). Editing the canonical website URL does not redirect drafts to a new renderer. The composition and popup editors wait up to 15 seconds for a verified readiness message. Retry reloads just the preview, preserving the open draft. The preview language can differ from the Admin language. The section frame sits above the rendered section and below its action toolbar, which follows the Admin direction.

About, Features, and Onboarding presentation settings belong in the generic section editor. Collection controls use the shared forms and Media Library.

## Accessibility and appearance

The Admin has independently managed language, direction, and appearance preferences. Verify Arabic and English layouts, keyboard order, focus return, accessible field errors, tables, dialogs, zoom, and reduced motion. The public preference cookie and public dark palette are separate contracts.

### Branding, colors and typography

Open **General → Branding** at `/general/branding`. Choose **Light** or **Dark** and click a color to open the picker beside its control. Use RGB sliders, a hexadecimal input or a preset. **Save color preset** adds the selected color to the shared palette. Select a saved color and choose **Remove preset** to delete it from the palette. Up to 24 unique custom colors can be stored. Close the picker with Escape or click outside it. The sample follows the selected palette and authoring language. The editor warns when the main text or button foreground has low contrast. Dark accents follow the brand palette until explicitly changed. **Use automatic color** removes a single override.

**Reset defaults** works independently for brand identity, brand assets, the active palette, the current typography language or the complete design including control radius. Identity restores the original bilingual names, descriptions and slug. Brand assets looks up canonical files in the current Media Library and restores the original empty dark-logo slot. If a file is missing or its identity is ambiguous, the editor retains its saved selection and shows a notice. Reset actions change the draft only. **Save changes** submits the edited values under the existing Branding permission and version checks. A design reset preserves custom swatches, header settings, unrelated layout tokens, descriptions and SEO overrides.

The versioned theme accepts named six-digit color roles in `lightEffects` and `darkColors` and validated swatches in `colorPresets`. Optional values preserve the original artwork and semantic defaults when absent. Choose **English** or **العربية** above the type controls. Each language has separate body and heading families and independent sizes and weights for hero, section and card titles, descriptions and labels. Existing themes use the original `typeScale` in both languages until an edit establishes an independent `typeScaleAr`. Responsive heading limits remain active. Public rendering and visual previews use the same theme.

On a successful save, the dashboard refreshes shared brand, surface, text and chart colors, including controls rendered in portals. Its original neutral colors remain in effect until a corresponding role is changed. Appearance preferences stay independent between the dashboard and public website.

### Device Hero controls

Enter the optional note immediately after Description. It appears below the public actions. **Below the hero buttons** controls three collapsible groups for benefits, Trustpilot and customer logos. Drag a handle, use keyboard sorting or press the arrow buttons to change the display order. Hiding a group retains its position and content. Older snapshots keep their previous Trustpilot placement until the order changes.

Leave the Trustpilot destination blank to link to its homepage, select an active managed profile or enter an HTTPS profile address. The customer endorsement, its images and the optional rating are independent of this destination. Images fit inside the circle by default. Choose **Crop photo to fill the circle** on a photograph to remove empty edges. Confirm the claim, images and rating before publishing.

**Expanding Cards** uses the shared color picker for each card, including feature and category references. The six original tones retain their preset names. Custom values are validated six-digit colors shared across languages. **Tabbed Slides** adjusts the default action color automatically when its tab tone changes.

Relevant source: [application routes](../../apps/admin-dashboard/src/app), [sidebar configuration](../../apps/admin-dashboard/src/components/sidebar-config.ts), [permission catalogue](../../packages/shared-types-validation/src/admin-permissions.ts), [grant policy](../../apps/backend-api/src/common/authorization/grant-policy.ts), and [staff policy](../../apps/backend-api/src/staff/staff-policy.ts).

### Compact settings and plan editing

Pricing plans group details, billing and actions beside modules, features and limits. The layout responds to the actual editor width. The website preview remains independent. In the popup editor, global identity and trigger controls sit beside targeting. The inspector uses campaign-specific tabs with keyboard navigation, error counts and separate localized media slots. Collapsed form groups retain their inputs.

The Device Hero inspector accepts a manual Trustpilot display value from zero to five at half-star increments. This choice is separate from the customer endorsement stars and does not fetch or verify ratings from an external service.
