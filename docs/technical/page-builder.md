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

The Page image in Search metadata drives the editor thumbnail and the public WebPage structured data. The sharing image supplies Open Graph and Twitter metadata. Both fields default independently to the designated Taskedin logo in the Media Library when available. Saving a custom asset in one field leaves the other unchanged. Public search engines choose their own result layouts.

Changing the Arabic slug of a published Page preserves its previous URL and published descendant paths with page-owned 301 redirects. Existing aliases follow the latest path. Renaming back retires that page’s alias at the destination. Home keeps the locale root path and the missing-page presentation remains a 404. Explicit editorial redirects keep their original targets.

On the edit screen, Basic information contains the searchable Source template picker. It shows active, compatible Templates with the source first. Each row offers separate Append and Replace actions. The confirmation describes the resulting section count and composition mode. A Page or section with unsaved edits must be saved or reverted before applying a Template. Creation still uses a single initial Template selection.

Search metadata and Social sharing start collapsed on edit. The adjacent search result preview reads the current draft in the selected language without requesting an external service. It uses an explicit canonical URL when present, otherwise the site URL, locale and Page ancestry. Home follows the public site-name rule. Other Pages use the localized SEO title or Page title and the public title template. The snippet is illustrative and can differ from search engine results.

The sticky Page header stops at the end of the overview. The visual toolbar then occupies the space below the Admin navigation while the canvas is in view. The selected device fits the available canvas until the author zooms manually. Selecting a device restores automatic fitting. Narrow phones start with the mobile preset and have a shortcut to the sections below the canvas.

Both **Save Page** buttons submit the same form. The editor checks changed metadata and available shared section schemas before writing. It saves changed metadata first, then edited sections in visual order. Each request carries the owner version from the last accepted write and each section carries its original expected version. The endpoints commit independently. A failed request stops the sequence and leaves the remaining drafts protected by the navigation guard. A retry submits only outstanding changes. Structural edits, Template sections and Block defaults keep their existing save actions.

The preview and section list share a transient drag order. The preview uses pointer capture, forwards wheel and edge scrolling to the parent and measures actual section heights. The parent accepts messages only from the paired preview window and origin. Escape cancels a move. A changed drop submits one dense order with the owner version. A failed save removes the projected order from both views. Keyboard users can pick up and drop via Space or Enter and move with the arrow keys.

The Blocks Library picker searches localized names and previous names, filters by layout and Page type, and keeps selections across filters and adds them in catalogue order. Thumbnails share batched Block definition requests and render frames only near the visible cards. The dedicated preview action does not select or add a Block.

### Shared Block controls

Checklist Split, Numbered Split and Logo Orbit expose `config.presentation.swapSides` and `showHeadingUnderline`. Wide layouts swap columns while narrow layouts keep the copy first. Only Numbered Split shows the underline by default. It retains legacy checklist snapshots without rendering or editing those rows.

Checklist benefits and integration nodes move by stable ID. Both translations, media, links and icons move together. The searchable Lucide gallery uses a fixed key list from `shared-types-validation/block-icons`, with smaller lists for renderers that require specific icons. A benefit can reference an image in `iconMediaId` shared by both translations. A missing or unavailable image falls back to its selected icon, then `badge-check`. Orbit media takes precedence over the selected fallback icon. The hub accepts `config.hubMediaId` and localized `hubText` with managed highlight markers.

The optional `config.buttonStyles` map stores primary and secondary actions, shared card styling, individual `card:<identity>` overrides and specialized actions such as quote and trial. The permitted styles are `main1`, `main2`, `secondary1`, `secondary2`, `slideArrow` and `cardAccent`. Unset actions inherit the existing Block design. The decoration dialog stages multiple choices until Apply selection. Cancel leaves the saved layer order and settings intact.

The Style tab groups fill, decorations and presentation settings separately. Heading, alignment and layout controls depend on the renderer. Clearing a window override restores inheritance. The Device Hero uses fill and decoration layers behind its device artwork. Its legacy background media field is ignored when old snapshots render. Other renderers retain their supported media fields. The immersive Card Wheel mirrors its label arc by direction and fades the edges except in forced-color mode.

### Independent section backgrounds

The optional `config.sectionBackground` applies to every renderer. It is stored on the same owner and follows the existing version, authorization, audit and publication flow. A write validates the background with `sectionBackgroundSchema` and the remaining config with its renderer schema. Custom Code validates both together and projects only the validated outer style alongside its public frame data.

| Field                 | Contract                                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`             | Editors write 1. Unknown versions are rejected.                                                                                                                      |
| `fill`                | Solid six-digit hex, linear gradient with an angle from 0 to 360 degrees, or circular radial gradient with x and y percentages                                       |
| `stops` on a gradient | Two to five hex colors with strictly increasing integer positions from 0 to 100                                                                                      |
| `decorations`         | Up to four unique registered kinds in paint order, each with a hex color, integer opacity from 0 to 100, integer scale from 25 to 200 and a boolean animation switch |

An absent layer inherits the original design, including the legacy presentation preset. An empty decoration array removes the original art. Resetting both overrides removes the whole property. Existing content requires no migration. A pasted style copies values and creates no relationship between Blocks.

Device Hero defaults to a sine grid, a left orb, a right orb and floating shapes in that paint order. The two orb kinds (`leftOrb` and `rightOrb`) use CSS gradients anchored to physical edges in both languages. Each can be edited, removed or reused from **Style → Decorations**. Editing the orbs alone preserves the native grid and floating shapes. Desktop, mobile and grid fallback images remain independent media fields. Scaling, opacity and layer order are independent. The hero artwork retains the same sixteen shapes and wave strokes after customization. Checklist Split's default `splitGlow` is an independent decoration behind the particles. An explicitly empty decorations list suppresses both.

The page editor enables Save Page on metadata or section draft changes and disables it again on reversion. Switching inspector tabs restores the scroll offset for that section and tab. Collection cards use drag handles, keyboard movement, collapse and per-item actions. Image recommendations are guidance and do not change upload validation. Formatting examples in the help dialog are local to the dialog and use the shared text parser.

Older snapshots may still contain `leftOrbMediaId` and `rightOrbMediaId`. Public reads, previews and publication ignore these retired bindings. Saving or copying a Device Hero drops them without deleting any media or modifying the source snapshot.

The shared `section-background` entry provides the registry, validation predicate, CSS formatter and editing presets. Color presets count distinct Block identities across base fills and gradient stops. A single-use color remains editable as Custom. Circular presets use the repeated glow colors on a light surface. More complex native blends retain their original rendering until customized.

### Blog index sections

The index has independent `blogsFeatured` and `blogsIndex` presets of `blog_listing`. The former owns its localized heading and a limit of 0–6 featured records. The latter owns discovery, empty states and a page size of 1–24. Each has its own localized read-more label. Hiding, moving or removing one does not require the other.

The migration splits each existing combined snapshot in its owner, preserving the grid ID, order relative to surrounding sections, visibility, lineage and both translations. It updates the affected owner versions and Template revisions together. The public renderer still recognizes a combined snapshot when no separate rail exists and the old featured fields remain.

### Blog Post sections

The default article still owns two snapshots. In `inner_hero`, localized `titleOverride` and `descriptionOverride` plus `config.mediaId` customize the header. Clearing those fields restores the Page title, post excerpt and cover. The default breadcrumb can be turned off with `showBreadcrumbs`.

For `blog_post_content`, each locale stores its opening `html` and up to 20 ordered `figures`. Each figure has a Media Library `mediaId` and optional `alt`, `caption` and subsequent `html`. Text-only snapshots remain valid. The API checks the total HTML length per locale before and after sanitization, with a 100,000-character ceiling and the existing combined HTTP request limit. The server validates image references and the renderer only uses media returned in the response. Raw image markup and scripts are excluded.

Optional localized fields include `heading`, `tocLabel`, `copyLabel` and `copiedLabel`. The shared switches `showToc`, `showCopyLink` and `showTags` default to enabled. Image removal preserves the subsequent text and library asset. Reordering swaps the images and their captions and descriptions while keeping text in reading order. Content-only edits follow the same section version and ownership rules as other Blocks.

## Mutation protocol

Page composition operations require `expectedOwnerVersion`. Operations addressing an existing section also require its expected section version when specified by the DTO. Reorder payloads identify the intended complete ordering. Services load the owner, verify preconditions, validate the resulting composition, update dense ordering, increment versions, and record the operation transactionally.

A mismatch returns HTTP 409 with a machine-readable conflict code and refresh guidance. The client must reload current state and preserve user intent for reconciliation. Do not retry a stale payload with an automatically substituted version.

Template composition has equivalent owner/section preconditions. Template metadata has version and revision concepts: the optimistic version detects concurrent mutation, while revision records a preset's changing application source. Block defaults have their own optimistic version and schema/catalogue revisions.

The source DTOs are the precise payload contract: [Page DTOs](../../apps/backend-api/src/cms/pages/dto/pages.dto.ts), [Template DTOs](../../apps/backend-api/src/cms/templates/dto/templates.dto.ts), [composition DTOs](../../apps/backend-api/src/cms/composition/dto/composition.dto.ts), and [Block DTOs](../../apps/backend-api/src/cms/blocks/dto/blocks.dto.ts).

## Validation and publication

All section content and configuration must match the registered allowlisted renderer schema and presentation preset. Media and destination references must resolve under their domain rules. Section settings cannot add arbitrary CSS, HTML, or executable script fields to ordinary Blocks. The existing Custom Code Block has a dedicated constrained model and isolated execution policy; it does not relax the normal section contract.

### Code Embed

The `global.custom_code.sandboxed` example is a self-contained launch checklist. Arabic and English have independent HTML and frame titles. The shared CSS and optional JavaScript use no external assets or requests. Native disclosure controls work immediately. To try progress tracking and reset in the editor, enable JavaScript and select **Run preview**. Editing the source stops execution. The saved enable switch controls public execution independently of the current preview run.

The public iframe loads lazily. Its heartbeat deadline starts after load or contact, with a bounded grace period when a visible frame missed its first load event during hydration. Background tabs suspend that deadline. Resize messages follow the natural content height within configured limits, including when content collapses. The fallback height reserves space until measurement. Section backgrounds stay outside the sandbox in both preview and public rendering.

A configured CTA stores one destination: a Page reference, a managed external-link key, or a permitted direct link. Do not retain a direct-link fallback alongside a managed destination. The API rejects conflicting targets, including Block defaults and copied section configurations; canonical starter seeds are checked against this same write contract.

Publication checks use Page purpose, active sections, schema validity, required content, and referenced data. Hidden/archived sections do not become public merely because a Page is published. Compatibility and required-section rules belong on the server, not only in the editor.

The active feature wheel identity is `cards_grid` with `featuresWheelV2`. Its retired V3 identity is a guarded migration source and is rejected for current authoring. Registering a new visual identity requires a coherent schema, Block catalogue entry, editor support, public renderer, and appropriate coverage.

### Card sources

Card Wheel and Image Carousel store ordered cards in `cards_grid`. Expanding Cards and Backdrop Carousel use `featureHighlights`. Each card has one source shared by Arabic and English. The editor marks sources used on another card and permits reuse. Changing the source preserves the card ID, position and applicable tone, then clears the previous copy, media and destinations.

- **Manual entry** stores independently authored localized copy and one shared media and destination selection.
- **Feature** stores `featurePageId`. Public rendering resolves the published Feature name, summary, media and destination. The Features index uses the same details and honors index visibility.
- **Feature category** stores `featureCategoryId`. The card uses the category name, its localized description when available and the first usable image from its published, reachable members in public order. An optional `imageMediaId` for grid cards or `mediaId` for highlights overrides this image. A category without a published, reachable member stays hidden. For members visible on the Features index, the action opens the parent index with `?category=` and the localized slug. The server preselects that category on first render. Remove references from Pages, Templates and Block defaults before deleting a category.

When an existing card is migrated with its authored appearance, the block stores references to the Feature and a Feature-owned card presentation. The presentation keeps the original localized copy, media, and destination for that preset. The section retains its card order, and changing the Feature selection uses the newly selected Feature's details.

Card Wheel shows card numbers unless `showCardIndex` is false. Existing `initialCardIndex` values remain readable. Image Carousel keeps the six translated accessibility labels in section content and exposes them on the Advanced tab.

## Page drafts and private previews

Show and Hide in the Page section list and canvas update the same local draft as section content and styling. Reversing the choice retains other edits. **Save Page** submits changes with the latest owner and section versions. A visibility-only save skips the content write. Successfully saved edits survive a later failure in the save sequence. Any remaining drafts stay in the editor for review.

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
