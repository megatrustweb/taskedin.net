# Page builder contracts

A Block is one complete visual section variant. “Block” and “Section” are equivalent product terms. The implementation retains technical names such as renderer, widget definition, and page widget to identify the rendering and persistence contracts.

## From a definition to a page

```mermaid
flowchart TD
    Renderer[Registered renderer] --> Block[Block defaults]
    Block -->|Copy on add| Template[Template sections]
    Block -->|Add directly| Custom[Custom composition]
    Template -->|Apply or replace| Bound[Page owns section copies in TEMPLATE mode]
    Bound -->|Text, media or config| Bound
    Bound -->|Structural change| Custom
    Custom -->|Replace from active template| Bound
    Custom -->|Append or reorder| Custom
```

A default edit affects the next copy. To investigate a published difference, open the Page that owns the rendered sections and inspect its versions and publication status.

## Ownership model

| Entity             | Ownership and purpose                                                    | Changes affect                         |
| ------------------ | ------------------------------------------------------------------------ | -------------------------------------- |
| `WidgetDefinition` | Developer-owned renderer key, schema, and technical defaults             | Code/schema registration               |
| `BlockDefinition`  | Code-registered Admin-visible variant linked to one renderer and style   | Defaults for future section additions  |
| `Template`         | Editable ordered preset with purpose metadata, revision, and version     | Future Template applications           |
| `TemplateSection`  | Template-owned snapshot of a Block's content/configuration               | That Template's future copied sections |
| `Page`             | Owns route, purpose, publication, metadata, and composition mode         | Its public content and behavior        |
| `PageWidget`       | Page-owned section snapshot with order, visibility, version, and lineage | That Page only                         |

Admins can edit Block defaults, but cannot create or delete Blocks or renderer definitions. `/pages/blocks` is the only Blocks Library route. Renderer keys and schemas are not a generic content authoring API.

## Library metadata and defaults

The [catalogue metadata](../../packages/shared-types-validation/src/block-metadata.ts) maps a stable Block key to bilingual names, descriptions, previous search names and a layout family. The stored category still identifies the source page type. Neither label nor family controls routing. Keep draft titles independent of the catalogue label.

A manual addition copies the current defaults. Existing product sections can retain their historical presentation when duplicated. Feature Guide is an independent Block and never changes the layout of adjacent sections.

The catalogue migration fills eligible starter defaults from published content in the same database. It skips staff-authored defaults and copies only local references. When no suitable sample exists, review starter data before using it. A later change to a source Page never refreshes a Block automatically.

### Editing and previewing a Block

The inspector starts in the Admin language. Changing a field's language edits that translation independently. Use structured collection controls for shared identities, links, media and localized labels. Preserve existing references when a destination is unavailable. Section pickers accept suitable logo and icon assets as well as images. Document downloads use PDFs.

The picker batches nearby definitions and starts up to two visible preview documents at a time. Fast scrolling cancels pending work. A mounted frame stays in place until its card is removed or the picker closes. The frame reports its navigation time with its ready message so duplicate announcements do not rebuild the same section. Unresponsive frames offer a retry. Only the hovered thumbnail plays, subject to reduced motion. The bridge checks the parent window and origin, and ordinary visual previews keep their own motion controls.

Standalone previews use the registered Block key to request relevant public collections. Page and Template previews retain all collections because sections can change without reloading the frame. Preview forms do not submit real requests. Download sections without a published tracking destination show a QR hint. Custom code thumbnails are inert, and the isolated editor starts with JavaScript disabled.

When taking a new snapshot from a published section, select its active instance explicitly and validate both translations, configuration and references. If different Pages reuse a Block, choose one source per variant. Compare Page and Template snapshots before and after the operation. Do not replace CMS collections with the rows visible in the preview.

## Snapshots and composition mode

Applying an active compatible Template copies its ordered sections once. The Page then owns content, configuration, media references, and managed links. `sourceTemplateId`, source revision, and section lineage describe origin; they do not create live inheritance. Editing a Block default or Template never silently updates an existing Page.

**Features → Add new feature** offers two system Feature Detail Templates for new drafts. The selected Template is copied when the draft is created, and the Features index is assigned as its parent. V1 is the default. Blog creation still applies the active system Blog Post Template automatically.

| Feature Detail Template    | Presentation                                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| V1 · Balanced product page | Split hero when media is configured, a link to the product tour, a horizontal process on wide screens, and grouped benefits and teams. |
| V2 · Feature guide         | Hero, an illustrated Feature Guide with optional contents and copy link controls, Related Page Cards, then Trust Banner.               |

V1 contains seven product sections. V2 uses the standalone `feature_guide` renderer with its own Arabic and English text, headings, lists, Media Library figures and captions. It shares the article sanitizer and reading layout. No Blog Post record is required. The section editor exposes the guide as a Block. Existing snapshots can still render the historical `featureDetailLayout` values.

The registration migration installs the renderer and portable Block defaults. An existing database needs a separate reviewed content update to replace the V2 Template and move any V3 Pages to V1 or V2. Check all references before archiving V3. Preserve Page IDs, routes and metadata. Never seed an existing environment to apply this change.

| Operation on a Page                                                 | Resulting composition mode |
| ------------------------------------------------------------------- | -------------------------- |
| Edit section content, config, media, or managed destination         | Preserve existing mode     |
| Add, append, duplicate, delete, reorder, hide, or restore a section | `CUSTOM`                   |
| Replace with a compatible active Template                           | `TEMPLATE`                 |
| Manually reverse earlier structural edits                           | Remains `CUSTOM`           |

`Page.purpose` determines routing and business behavior. Applying a different Template does not change that purpose. The Admin can choose active Templates subject to validated compatibility; a Template name or key is not a route switch.

Do not infer `TEMPLATE` by comparing visible output or section count. The mode is an explicit transactional domain state. Restore it through the validated replace operation only.

### Page editing and the live preview

Page and Template editors stage adds, multi-select additions, duplication, deletion, visibility and order locally. Page editors also stage Template replacements and appends. Undo and Redo affect the canvas until an explicit save. The editor checks changed metadata and available shared section schemas before writing. A private preview can render the full staged order, including new Blocks.

See [Feature Detail blocks](feature-detail.md) for item limits, artwork and Media Library controls.

The Page image in Search metadata drives the editor thumbnail and the public WebPage structured data. The sharing image supplies Open Graph and Twitter metadata. Both fields default independently to the designated Taskedin logo in the Media Library when available. Saving a custom asset in one field leaves the other unchanged. Public search engines choose their own result layouts.

Changing the Arabic slug of a published Page preserves its previous URL and published descendant paths with page-owned 301 redirects. Existing aliases follow the latest path. Renaming back retires that page’s alias at the destination. Home keeps the locale root path and the missing-page presentation remains a 404. Explicit editorial redirects keep their original targets.

On the edit screen, Basic information contains the searchable Source template picker. It shows active, compatible Templates with the source first. Each row offers separate Append and Replace actions. The confirmation describes the resulting section count and composition mode. A Page or section with unsaved edits must be saved or reverted before applying a Template. Disabled actions explain the applicable restriction on hover or keyboard focus, including unsaved edits, an operation in progress, missing permission or an empty source for Append. Creation still uses a single initial Template selection.

Search metadata and Social sharing start collapsed on edit. The adjacent search result preview reads the current draft in the selected language without requesting an external service. It uses an explicit canonical URL when present, otherwise the site URL, locale and Page ancestry. Home follows the public site-name rule. Other Pages use the localized SEO title or Page title and the public title template. The snippet is illustrative and can differ from search engine results.

The sticky Page header stops at the end of the overview. The visual toolbar then occupies the space below the Admin navigation while the canvas is in view. The selected device fits the available canvas until the author zooms manually. Selecting a device restores automatic fitting. Narrow phones start with the mobile preset and have a shortcut to the sections below the canvas.

**Save as draft** and **Save and publish** submit the same editor document. Published Pages and active Templates retain their public versions when staff save a draft. The editor restores the working copy on reopening and displays a notice. On a stale version, the editor requires reconciliation or confirmed removal of that draft. A publish request validates and writes the composition, metadata and associated Feature or Blog fields in one transaction. Validation failure keeps the working copy and public state intact. A new owner is created in draft status before its first publish attempt. A failed first publication leaves that draft accessible.

The preview and section list share a transient drag order. The preview uses pointer capture, forwards wheel and edge scrolling to the parent and measures actual section heights. The parent accepts messages only from the paired preview window and origin. Escape cancels a move. A changed drop stages one dense order for the next save. A failed save retains the projected order in both views. Keyboard users can pick up and drop via Space or Enter and move with the arrow keys.

The Blocks Library picker searches localized names and previous names, filters by layout and Page type, and keeps selections across filters and adds them in catalogue order. Thumbnails share batched Block definition requests and render frames only near the visible cards. The dedicated preview action does not select or add a Block.

### Shared Block controls

Sliders share autoplay, loop, interval, pause-on-hover and pause-on-hold controls. Hold is enabled by default and hover is opt-in. A pause preserves elapsed time. Icon Steps supports a gallery icon per item. Action Bar accepts a short supporting note and up to three icon and label pairs.

Checklist Split, Numbered Split and Logo Orbit expose `config.presentation.swapSides` and `showHeadingUnderline`. Wide layouts swap columns while narrow layouts keep the copy first. Only Numbered Split shows the underline by default. It retains legacy checklist snapshots without rendering or editing those rows.

Section image pickers start with a shared Media Library selection. Separate Arabic and English choices are stored as validated entries in `config.localizedImages`. A path identifies the field and any stable item IDs, including nested tab slides. The renderer applies the selected locale before building the view model. Reordering keeps the image with its row. Returning to shared mode removes that field’s overrides. Existing Split Hero selections are read until the corresponding field is edited. PDF destinations keep their own picker.

Split Hero accents and Text and Steps points accept a gallery icon or localized media. Split Hero also supports independent symbol and background colors. Turning off the background enlarges the symbol.

Checklist Split also serves About pages and templates. The Image Callouts consolidation changes the block reference and converts each bullet label into a benefit title in place. It keeps section IDs, ordering, visibility, template lineage, image references and destinations. Each affected owner advances by one version. The migration retains the retired defaults in the audit log and leaves the shared Checklist defaults intact.

Checklist benefits and integration nodes move by stable ID. Both translations, media, links and icons move together. The searchable Lucide gallery uses a fixed key list from `shared-types-validation/block-icons`, with smaller lists for renderers that require specific icons. A benefit can reference a shared image in `iconMediaId` with optional language overrides. A missing or unavailable image falls back to its selected icon, then `badge-check`. Orbit media takes precedence over the selected fallback icon. The hub accepts `config.hubMediaId` and localized `hubText` with managed highlight markers.

Device Hero and List Banner store localized `benefits` rows with a `label` in each language. Both languages share the row ID, `iconKey`, optional six-digit hex `iconColor` and `iconMediaId`. The first list edit upgrades legacy strings to rows. Selecting an image preserves the gallery fallback. Choosing a gallery icon clears the image selection. Device Hero accepts up to three rows and exposes `config.showBenefits` independently of the Trustpilot link.

The optional Device Hero note uses `heroNote`. The customer endorsement uses localized `evidenceText`, up to five shared `evidenceLogos` rows and an optional integer `config.evidenceStars` from zero to five. Zero hides the stars. Set `config.showEvidence` to show the endorsement and `config.trustpilotFirst` to position the review link before the benefits.

For Device Hero, enable `config.showTrustpilot` and enter one HTTPS profile address in `config.trustpilotUrl` or select an active External Link by `config.trustpilotExternalLinkKey`. Each language may override the default link text through `trustpilotLabel`. The public renderer checks the resolved host and review path before displaying the link. A real profile stays hidden with an empty, inactive or invalid destination. New sections can show labeled examples before a profile is chosen. The example links to the Trustpilot homepage. An explicit profile supersedes the example.

**Style → Button styles** opens a searchable preview gallery for each available action. Search in Arabic or English by design or source section. The gallery includes both header designs, reusable Home actions and the original six styles. The [shared allowlist and defaults](../../packages/shared-types-validation/src/button-styles.ts) define which design the editor shows for each renderer, preset and action. Defaults follow the Block when used on another page. **Block default** clears the override and marks the corresponding gallery tile as selected. The reset action never appears as another selectable design. For families with their own native treatments, the swatch represents the action type and reset retains its original markup.

The optional `config.buttonStyles` map stores explicit choices only. An individual `card:<identity>` choice takes priority over `cards`. In Plan Offers the `highlighted` action inherits an explicit `quote` choice until edited separately. With neither set, the featured plan retains its distinctive design. Selecting a card's own design can override a group choice. Reset removes the individual choice and restores inheritance. These edits use the section's existing history and save flow, leaving content, destinations and existing snapshots intact.

Tabbed Slides and Logos and Metrics accept the existing named tones and six-digit hex colors. A preset remains a name when the editor saves it. The slider derives its text, button contrast, soft surfaces and decorative circle from the active tone. Opening a tab in the inspector sends its position and section ID to the preview. This interaction changes only the visible panel and leaves the undo history intact.

Logos and Metrics uses `config.logoGap` in CSS pixels from 12 to 160, with a default of 56. The image recommendation changes from 128 × 128 with a label to 480 × 160 for artwork alone. Set `config.showLogoLabels` to false to hide labels while retaining accessible names. Metrics wrap into centered rows of up to four.

The decoration dialog stages multiple choices until Apply selection. Cancel leaves the saved layer order and settings intact.

The Style tab groups fill, decorations and presentation settings separately. Heading, alignment and layout controls depend on the renderer. Clearing a window override restores inheritance. The Device Hero uses fill and decoration layers behind its device artwork. Its legacy background media field is ignored when old snapshots render. Other renderers retain their supported media fields. The immersive Card Wheel mirrors its label arc by direction and fades the edges except in forced-color mode.

### Shared hero icons and FAQ compositions

Form Link Hero and Split Hero share the **Floating icons** editor. Authors can reorder up to five icons, choose a gallery icon or localized media, and set the icon and background colors. The icon list, colors and background visibility stay synchronized between languages. A missing list uses the design's defaults. An empty list intentionally hides every icon.

The FAQ Template uses Form Link Hero with independently authored FAQ copy, a support action and three help icons. The `merge_status_panel_hero` migration replaces the former Status Panel Hero in Pages, Templates and editorial drafts. It keeps section order, existing links and custom copy. Only the exact previous seed descriptions receive the new FAQ wording. The migration removes the status panel fields and retires its Block definition. It records the previous definition in `block.merge` and changed fields per section in `block.merge_section`. Any corrective migration should verify owner and section versions against these entries before restoring values to avoid overwriting later edits.

### Independent section backgrounds

The optional `config.sectionBackground` applies to every renderer. It is stored on the same owner and follows the existing version, authorization, audit and publication flow. A write validates the background with `sectionBackgroundSchema` and the remaining config with its renderer schema. Custom Code validates both together and projects only the validated outer style alongside its public frame data.

| Field                 | Contract                                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`             | Editors write 1. Unknown versions are rejected.                                                                                                                      |
| `fill`                | Solid six-digit hex, linear gradient with an angle from 0 to 360 degrees, or circular radial gradient with x and y percentages                                       |
| `stops` on a gradient | Two to five hex colors with strictly increasing integer positions from 0 to 100                                                                                      |
| `decorations`         | Up to four unique registered kinds in paint order, each with a hex color, integer opacity from 0 to 100, integer scale from 25 to 200 and a boolean animation switch |

An absent layer inherits the original design, including the legacy presentation preset. An empty decoration array removes the original art. Resetting both overrides removes the whole property. Existing content requires no migration. A pasted style copies values and creates no relationship between Blocks.

Scroll Mask is a reusable decoration. Set the optional boolean `reverse` on this layer to start visible and cover the section during the scroll. Wide Device View docks its floating logo above the heading during the elliptical reveal. Its compact sticky panel stays centered and caps its height. It reveals the entire section over the entry portion of its scroll range. Color and opacity control the initial cover and scale adjusts edge softness. Disabling animation leaves a faint static edge tint behind the section. Removing the decoration removes the effect. An empty decorations array disables native artwork.

Device Hero defaults to a sine grid, a left orb, a right orb and floating shapes in that paint order. The two orb kinds (`leftOrb` and `rightOrb`) use CSS gradients anchored to physical edges in both languages. Each can be edited, removed or reused from **Style → Decorations**. Editing the orbs alone preserves the native grid and floating shapes. Desktop, mobile and grid fallback images remain independent media fields. Scaling, opacity and layer order are independent. The hero artwork retains the same sixteen shapes and wave strokes after customization. Checklist Split's default `splitGlow` is an independent decoration behind the particles. An explicitly empty decorations list suppresses both.

The page editor offers publication for saved drafts even when the open form has no new edits. Switching inspector tabs restores the scroll offset for that section and tab. Collection cards use drag handles, keyboard movement, collapse and per-item actions. Image recommendations are guidance and do not change upload validation. Formatting examples in the help dialog are local to the dialog and use the shared text parser.

Older snapshots may still contain `leftOrbMediaId` and `rightOrbMediaId`. Public reads, previews and publication ignore these retired bindings. Saving or copying a Device Hero drops them without deleting any media or modifying the source snapshot.

The shared `section-background` entry provides the registry, validation predicate, CSS formatter and editing presets. Color presets count distinct Block identities across base fills and gradient stops. A single-use color remains editable as Custom. Circular presets use the repeated glow colors on a light surface. More complex native blends retain their original rendering until customized.

### Blog index sections

The index has independent `blogsFeatured` and `blogsIndex` presets of `blog_listing`. Discovery updates the results in place when a filter changes or after a 400 ms typing pause. Categories and tags respect their configured order and must have a published matching record. `blogsFeatured` owns its localized heading and a limit of 0–6 featured records. `blogsIndex` owns discovery, empty states and a page size of 1–24. Each has its own localized read-more label. Hiding, moving or removing one does not require the other.

The migration splits each existing combined snapshot in its owner, preserving the grid ID, order relative to surrounding sections, visibility, lineage and both translations. It updates the affected owner versions and Template revisions together. The public renderer still recognizes a combined snapshot when no separate rail exists and the old featured fields remain.

### Blog Post sections

The starter Blog Post Template orders Article Cover, Article Body and Related Articles. In `inner_hero`, localized `titleOverride` and `descriptionOverride` plus `config.mediaId` customize the header. Clearing those fields restores the Page title, post excerpt and cover. The default breadcrumb can be turned off with `showBreadcrumbs`.

For `blog_post_content` and `feature_guide`, each locale stores opening `html` and ordered media rows in `figures`. A row stores the first Media Library `mediaId`, optional `alt` and `caption`, up to three optional `companions` with the same media fields, and optional subsequent `html`. Text-only and single-image snapshots remain valid. Rows can be adjacent or interleaved with prose. A document can reference up to 200 assets per locale within the shared page media budget. The API checks the total HTML length per locale before and after sanitization, with a 100,000-character ceiling and the existing combined HTTP request limit. A single batched lookup checks public images and supported videos, with covers restricted to images. Embedded media markup and scripts are excluded.

Optional localized fields include `heading`, `tocLabel`, `copyLabel` and `copiedLabel`. The switches `showToc`, `showCopyLink` and the article-only `showTags` default to enabled. Row removal preserves the subsequent text and library assets. Reordering moves files with captions and descriptions while keeping text in reading order. Content-only edits follow the same section version and ownership rules as other Blocks.

Related Articles (`blog_post.blog_listing.blogsRelated`) uses the `blog_listing` renderer with its own `blogsRelated` preset. Each locale owns a `title` and fallback `readMoreLabel`. The section accepts shared styling. The [public recommendation query](api-reference.md#public-read-and-submission-api) owns selection and the three-card limit. Applying a Template copies this section once. On an existing installation, [registration](database.md#deployment-workflow) preserves edited compositions. Append the Block separately to the Template and each intended Page to keep existing article content.

## Mutation protocol

The low-level history API remains available through `POST /cms/pages/:id/sections/history` or `POST /cms/templates/:id/sections/history`. [History DTOs](../../apps/backend-api/src/cms/composition/dto/section-history.dto.ts) describe the complete target order, retained IDs, new snapshots and explicit removals. The transaction checks the owner version, locks owned sections, checks the versions of removed sections, validates new snapshots and records the audit event. It rejects missing or duplicate IDs and protected dependencies. A Page remains in `CUSTOM` after reversing a structural edit.

Restoring a previously persisted deletion through that API creates a new identity. The editor maps earlier steps to that identity, brings back local drafts separately, and keeps the server versions from the latest response. History does not recreate external references or QR statistics. The client refuses to infer removals from an unexpected order or changed saved content. Failed replays must leave the undo and redo stacks intact.

Page composition operations require `expectedOwnerVersion`. Operations addressing an existing section also require its expected section version when specified by the DTO. Reorder payloads identify the intended complete ordering. Services load the owner, verify preconditions, validate the resulting composition, update dense ordering, increment versions, and record the operation transactionally.

A mismatch returns HTTP 409 with a machine-readable conflict code and refresh guidance. The client must reload current state and preserve user intent for reconciliation. Do not retry a stale payload with an automatically substituted version.

Template composition has equivalent owner/section preconditions. Template metadata has version and revision concepts: the optimistic version detects concurrent mutation, while revision records a preset's changing application source. Block defaults have their own optimistic version and schema/catalogue revisions.

The source DTOs are the precise payload contract: [Page DTOs](../../apps/backend-api/src/cms/pages/dto/pages.dto.ts), [Template DTOs](../../apps/backend-api/src/cms/templates/dto/templates.dto.ts), [composition DTOs](../../apps/backend-api/src/cms/composition/dto/composition.dto.ts), and [Block DTOs](../../apps/backend-api/src/cms/blocks/dto/blocks.dto.ts).

## Validation and publication

All section content and configuration must match the registered allowlisted renderer schema and presentation preset. Media and destination references must resolve under their domain rules. Section settings cannot add arbitrary CSS, HTML, or executable script fields to ordinary Blocks. The existing Custom Code Block has a dedicated constrained model and isolated execution policy; it does not relax the normal section contract.

### Code Embed

The `global.custom_code.sandboxed` example is a seven-section marketing page with separate Arabic and English markup. Its project brief, review questions and handoff message use native disclosures that work without scripts. Shared CSS responds to the host’s light or dark appearance and reduced-motion preference. Optional JavaScript adds an interactive checklist and reset action. The example loads no external assets.

The editor creates a separate sandbox runtime for every Code Embed in the current composition, including unsaved additions, duplicates and sections restored from history. It waits for the instance token before sending the first preview. To run the example script, enable JavaScript in the section and choose **Run preview**. Editing source stops execution. The saved enable switch controls public execution independently.

The public iframe loads lazily. Its heartbeat deadline starts after load or contact, with a bounded grace period when a visible frame missed its first load event during hydration. Background tabs suspend that deadline. Resize messages follow the natural content height within configured limits, including when content collapses. The fallback height reserves space until measurement. Section backgrounds stay outside the sandbox in both preview and public rendering.

A configured CTA stores one destination: a Page reference, a managed external-link key, or a permitted direct link. Do not retain a direct-link fallback alongside a managed destination. The API rejects conflicting targets, including Block defaults and copied section configurations; canonical starter seeds are checked against this same write contract.

Publication checks use Page purpose, active sections, schema validity, required content, and referenced data. Hidden/archived sections do not become public merely because a Page is published. Compatibility and required-section rules belong on the server, not only in the editor.

The active feature wheel identity is `cards_grid` with `featuresWheelV2`. Its retired V3 identity is a guarded migration source and is rejected for current authoring. Registering a new visual identity requires a coherent schema, Block catalogue entry, editor support, public renderer, and appropriate coverage.

### Card sources

Card Wheel and Image Carousel store ordered cards in `cards_grid`. Expanding Cards and Backdrop Carousel use `featureHighlights`. Each card has one source shared by Arabic and English. The editor marks sources used on another card and permits reuse. Changing the source preserves the card ID, position and applicable tone, then clears the previous copy, media and destinations.

- **Manual entry** stores independently authored localized copy and a shared destination and a shared or localized image selection.
- **Feature** stores `featurePageId`. Public rendering resolves the published Feature name, summary, media and destination. The Features index uses the same details and honors index visibility.
- **Feature category** stores `featureCategoryId`. The card uses the category name, its localized description when available and the first usable image from its published, reachable members in public order. An optional `imageMediaId` for grid cards or `mediaId` for highlights overrides this image. A category without a published, reachable member stays hidden. For members visible on the Features index, the action opens the parent index with `?category=` and the localized slug. The server preselects that category on first render. Remove references from Pages, Templates and Block defaults before deleting a category.

When an existing card is migrated with its authored appearance, the block stores references to the Feature and a Feature-owned card presentation. The presentation keeps the original localized copy, media, and destination for that preset. The section retains its card order, and changing the Feature selection uses the newly selected Feature's details.

Card Wheel shows card numbers unless `showCardIndex` is false. Existing `initialCardIndex` values remain readable. Image Carousel keeps the six translated accessibility labels in section content and exposes them on the Advanced tab.

## Page drafts and private previews

The [editorial endpoint](../../apps/backend-api/src/cms/editorial/editorial.controller.ts) accepts the owner version, draft identity and version, save intent and optional typed content. An omitted section list preserves the composition. A supplied list describes the complete desired order. Each retained ID carries its section version. New sections use version zero and an active Block reference. The server locks the owner and section set, checks template lineage and protected dependencies, validates changed rows, and audits the result. Drafts for active owners are checked against database constraints under a transaction savepoint. Only the working copy and its audit survive that validation step. Publishing consumes the working copy in the same transaction as the new version.

**Preview Page** opens a separate tab on the configured public renderer. The editor sends metadata, pending section changes and any Blog presentation edits to `POST /api/v1/cms/pages/:id/private-preview`. The API checks staff permissions, the Admin origin for cookie requests, ownership and versions. It validates changed content against each original renderer and omits hidden sections. Previewing leaves Page records, publication, scheduling and the published route unchanged.

The [preview store](../../apps/backend-api/src/cms/private-preview/private-preview.store.ts) keeps a snapshot of up to 1 MiB in Redis for ten minutes. Anyone who holds the private link can view this snapshot in either language until expiry. Each preview creates a new snapshot. Treat the link as a secret and keep it out of logs, analytics and support material.

The [private preview route](../../apps/public-website/src/app/admin-preview/private/page.tsx) reads the opaque key from the URL fragment in the browser. A server function redeems it with a POST body against `/api/v1/public/page-previews`. The route requests private, uncached delivery and excludes indexing. It uses the public renderer with campaign delivery, analytics, live form submissions and author JavaScript disabled. Missing or expired links show an unavailable state. Redis failures do not fall back to public content.

## Template lifecycle

All Templates and Blocks support archive and restore only. Templates can be duplicated. Dependency inspection lists related Pages and sections. See [CMS deletion and archival](cms-deletions.md) for the preview and confirmation flow for Pages, Features, Blog posts, categories and tags. Archiving preserves those relations and existing copied Page content, while preventing future use under active-only rules.

Use schema migrations for data-model changes and deliberate content synchronization for content movement. Re-running a development seed or changing a Template is not a deployment strategy for existing CMS Pages.

### Refresh local defaults from reviewed Pages

The operator-only [default planner](../../apps/backend-api/src/operations/library-defaults/adopt-defaults.ts) accepts an ordered list of Template keys and source Page slugs from the local development database. The caller authenticates the operator and supplies the active Super Admin ID. The planner checks permissions and accepts published Pages that match both the Template and purpose. It requires an explicit reviewed draft flag to use a draft policy. The blank Template uses the developer-owned Code Embed example. Scripts authored on Pages are excluded.

Call `adoptDefaults` without an approval digest first. Review the counts, source records and skipped Blocks before supplying the exact digest on a second call. A changed plan requires a fresh review. Each Template keeps every occurrence of a Block, including its ordering, visibility, localized content and presentation. The first occurrence in source order provides the reusable Block default. Existing section IDs and required flags are retained. Unmatched destination sections stop the operation. Global branding, links and collections stay managed by their owners.

Writes run in a serializable transaction with version checks and audit events. Rerun the plan and verify zero differences, then run `corepack pnpm --filter @taskedin/database composition:verify`. This operation never writes Pages or publishes drafts. It has no HTTP, startup or deployment trigger.

Relevant source: [Page composition service](../../apps/backend-api/src/cms/composition/page-composition.service.ts), [Template composition service](../../apps/backend-api/src/cms/composition/template-composition.service.ts), [snapshot service](../../apps/backend-api/src/cms/composition/composition-snapshot.service.ts), and [schema](../../packages/database/prisma/schema.prisma).
