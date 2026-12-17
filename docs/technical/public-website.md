# Public website

The public application renders published CMS pages through Next.js App Router. The root route and catch-all route share a route renderer and `PublicShell`. Page purpose selects business behavior while section definitions select visual presentation. Most content lives in Server Components; client components provide progressive enhancements.

## Resolve a public URL

```mermaid
flowchart TD
    Path[Requested path] --> Rule{Managed redirect?}
    Rule -->|Yes| Redirect[Return configured destination]
    Rule -->|No| Page{Published path reachable?}
    Page -->|Yes| Render[Select page purpose and registered sections]
    Page -->|No| Alias{Generated alias available?}
    Alias -->|Yes| Move[Redirect and preserve query]
    Alias -->|No| Missing[Handle confirmed missing page]
    Render --> Output[Localized HTML and metadata]
```

This diagram summarizes page and alias precedence. See [General settings](general-settings.md#root-routing-and-search-discovery) for landing page overrides and [the request flow](architecture.md#public-request-flow) for unavailable upstreams.

## Routes and localization

Arabic and English are independently authored in paired fields. The configured default language has no prefix; the secondary language uses `/en` or `/ar`. With Arabic as default, Home is `/`, English Home is `/en`, and a managed About slug might resolve to `/about-us` and `/en/about-us`. If English becomes default, the prefixes reverse. Parent Pages contribute localized path segments.

These starter paths describe the development content, not fixed router definitions:

| Purpose          | Starter path                                                                      | Content source                                                          |
| ---------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `HOME`           | `/`                                                                               | 18-section Home composition                                             |
| `ABOUT`          | `/about-us`                                                                       | About blocks with a repeatable product spotlight                        |
| `FEATURES_INDEX` | `/features`                                                                       | Three sections; Feature metadata joined to published detail Pages       |
| `FEATURE_DETAIL` | `/features/<slug>`                                                                | Product sections or an illustrated guide with related Feature metadata  |
| `PRICING`        | `/pricing`                                                                        | Managed plans, modules, comparison rows, and composition                |
| `BLOG_INDEX`     | `/blogs`                                                                          | Four sections with independent featured articles and a paginated grid   |
| `BLOG_POST`      | `/blogs/<slug>`                                                                   | Published Blog record linked to a reachable Page                        |
| `ONBOARDING`     | `/onboarding`                                                                     | Four sections; published tutorials and active categories                |
| `FAQ`            | `/faqs`                                                                           | Four sections with a searchable directory of published app questions    |
| `CONTACT`        | `/contact-us`                                                                     | Four sections; managed contact information and service-request form     |
| `POLICY`         | `/privacy-policy`, `/terms-and-conditions`, `/returns-policy`, `/delivery-policy` | Four-section policy composition; independently authored legal documents |
| `STANDARD`       | Managed slug                                                                      | Generic composition                                                     |
| `NOT_FOUND`      | Internal error handling                                                           | Localized managed not-found presentation                                |

The database owns slugs and parent relations. Do not hardcode these starter paths into a feature's business rules. The public page tree includes locale availability and reachable parents; link generation and sitemap generation use that model. Missing or unpublished ancestors, cycles, or unavailable locale content can make a descendant unreachable.

Legacy footer groups may contain an unprefixed path in the default language. Resolve recognized page paths through the published route catalogue for the visitor's locale. Keep explicit language choices, query strings, fragments and external destinations intact.

### Home interactions

Home keeps the full section markup in the initial response. The interaction modules can start their imports together when they find their own marker in that markup. A missing marker leaves the normal dynamic import available for client navigation and late sections. The compact feature wheel imports the capability helpers, so avoid fetching a separate capability bundle speculatively. Verify request overlap, transfer sizes and the initial visible sections with JavaScript disabled after changing the bundle graph.

The motion controller and the interaction components share one viewport snapshot before applying styles. Replay observers use the section shell's known bounds. On rapid scroll jumps the recovery pass measures all candidate shells before updating any of them. Measure compact wheel cards only near the viewport, and use the browser's observed text width for rotating phrases. Preserve the in-flow phrase until its first measurement.

The first features section (`showcaseSlider`) extends only its scroll track to the edge of the section. The first card follows the logical page gutter and the footer action stays centered in the content column. Keep the track's scroll padding and `--carousel-alignment-inset` equal so keyboard navigation, native snapping and loop recentering land at the same position. Update `showcaseImageSizes` alongside changes to card width or padding.

As the showcase approaches the viewport, it promotes the visible responsive images and the next two logical images to eager loading. A looping rail wraps the lookahead. The browser can also load other lazy images independently. Only pending artwork shows the placeholder, and the section motion policy controls its animation. The original server-rendered images remain usable without JavaScript. The Use Cases carousel has its own presentation and loading behavior.

Use Cases centers the active card. Cards visible at either edge can belong to a neighboring copy of the loop. All copies participate in the same entrance and replay sequence, with delays based on the logical card index. Keep horizontal touch scrolling native and pause autoplay while a finger is down. When testing mouse dragging, also check that a click without dragging follows the managed card link.

Below 840 CSS pixels, the feature explorer uses equal grid rows sized by the tallest localized card. A solid backing covers the previous card during stacking. The sticky inset uses the measured row height and the small viewport so the action and artwork stay reachable. Without measurement the list flows normally. Reduced motion removes the sticky offsets and transforms. Larger layouts keep the desktop wheel. Direct selection updates its scroll anchor immediately and moves keyboard focus without scrolling. Other page navigation retains the visitor's motion preference.

The legacy capability snapshots originally shared the sample meeting board. Only snapshots referencing the exact sample asset can substitute a Feature image or a matching showcase presentation selected on the same localized page. Preserve the original when the source is unavailable or ambiguous. Explicitly selected replacement media stays authoritative.

Verify the desktop keyboard exit and mobile scroll reversals in the public Home and Home layout Playwright suites. Include both directions, reduced motion, short viewports, footer navigation and the no-JavaScript fallback. Compare scroll timing in new browser processes with the locale order reversed to separate first-use rendering costs from localization effects.

Policy pages keep four independently styled sections in order. The hero introduces the document, the article links its table of contents to the managed headings, resource cards offer related destinations, and the closing action opens contact. The privacy, terms and returns seed documents contain product guidance under review. Approval and effective dates belong to the policy owner. Delivery shares the renderer but retains its own content.

The header follows the first scroll with the page until its full height has cleared the viewport. Scrolling up restores the navigation. A link activation closes the Features branch, including during same-route navigation. The shell preview keeps the announcement independent of any dismissal in the public session.

Generic display helpers can fall back to the other language for some labels and slugs. That is a resilience mechanism, not translation or authoring. Policy documents are stricter: legal content has no cross-language fallback. Review both languages before publication.

The route proxy checks managed redirects before page resolution. A missing page can redirect to an available secondary-language path; otherwise it rewrites to a localized system not-found page with HTTP 404 and `noindex`. Retired Feature routes remain managed permanent redirects. Preview, sandbox, API, uploads, and framework asset paths have separate handling.

## Collections and managed destinations

Feature detail pages own their ordered blocks. The product template uses a hero, challenges, steps, benefits and teams, a gallery, related features and a closing action. The guide template uses the same hero, a standalone illustrated guide, related features and the closing action. Each block renders its selected fill and decorations independently. A saved empty decoration list suppresses the defaults. A wide hero can also show the current feature's card image. The reading style loads only for a guide, after the shared article styles. Existing pages pick up these renderer changes without applying a template again.

The FAQ page keeps the hero, question directory, next steps and closing call to action in the page composition. Each uses the shared background controls. An explicit empty decoration list hides default artwork. The directory renders all published answers in the initial HTML, then enables local search, topic filters and independently expandable questions. Arabic search ignores vowel marks, tatweel and common alef variations. Topic totals reflect the full collection and the live result count reflects both filters. Questions may also appear on Home or Pricing. Preserve identifiers and check those selections when editing a shared answer.

Sections reference shared collection data rather than duplicating all content in a page. Features, Blog, FAQ, Onboarding, Pricing, request types, media, and managed destinations have dedicated API projections. Blog search supports localized category/tag slugs and pagination. Features navigation and the Features index use the same canonical Page relations. A Blog listing requires a published, route-reachable record; a database row alone does not establish a public article URL.

The **About** template starts with ten blocks. An edited page can also show a product spotlight both before the story and after the principles. Each instance keeps its own localized content, media and destination settings. The About style family carries its own capability panel styles so a page containing only About blocks can render the selector. At desktop widths the five panels expand individually. With reduced motion, without JavaScript, or at smaller widths, all panels remain in document flow. The origin timeline keeps its native artwork in the pinned viewport until a decoration override is saved. It reverts to normal flow when the content cannot fit.

The **Onboarding** hero, learning path, tutorial library and CTA share the section background presets. Each block accepts independent fill and decoration overrides. An explicit empty decorations list clears the default layers. Managed hero media and tutorial thumbnails replace the built-in artwork. The featured tutorial stays above the filterable catalogue. Search and category filters work together, and Escape clears the search while keeping the selected category. Only tutorials with a resolved video URL and action label show playback links.

The **Card Directory** (`feature_listing` with the `featuresIndexGrid` preset) renders every published, index-visible Feature matching the active category and search. It uses one column below 600px, two from 600px, three from 840px and four from 1600px. Filtering preserves the column width. The directory title and description start empty and centered. Each appears only when present in the current language. The hero link still targets the directory when both are empty.

The block's **Content** tab stores six optional booleans in section config. `showCardIcon`, `showCardTitle`, `showCardCategory`, `showCardDescription`, `showCardImage` and `showCardButton` all default to true. A hidden action leaves the card itself linked to the Feature. The Features menu takes its phone image from the parent navigation item's featured media. Its pointer movement shares the Phone and QR effect and respects reduced motion.

The Features directory uses the existing hero, listing, and CTA Blocks. The hero accepts Media Library artwork and links to the first active Features directory on the page. The directory combines localized text search with configured category filters. The initial browser view shows six cards before expansion, while server-rendered markup includes every eligible Feature. Heading, description, search label, card metadata, category order, and trial/contact destinations remain CMS-owned.

CTAs can resolve to published Page IDs or active managed external-link keys. Free trial, subscription, app support, app stores, platforms, and social destinations stay CMS-managed. Missing approved URLs render as unavailable according to the component contract; source code must not invent destinations.

## Popup scheduling

A public Page can match multiple active campaigns. The API resolves campaigns in parallel with media and limits the wait for the optional campaign query to 500 ms. It skips invalid projections independently. The legacy `popup` field contains the first match or null. Multiple matches also carry an ordered `popups` array. The website validates each entry and mounts one controller per page, language and campaign revision set.

An absent trigger means the existing `delayMs` after document load. Client navigation uses the new page mount time. Scroll progress uses the distance from the top divided by the available vertical scroll range. Short pages with no scroll range never trigger a scroll event. A fast jump consumes all crossed thresholds and presents the latest one. For equal thresholds, higher priority wins, then ascending campaign ID. A new due campaign replaces the open one without persisting a dismissal for the replaced campaign.

The controller defers while another modal or menu is open, the document is hidden, an outside field is being edited, or a lead is being submitted. A shared overlay lock coordinates scroll, focus restoration and Escape. A manual dismissal applies to that campaign revision in session or persistent storage. Cleanup only retires older revisions.

Warm the matching image, dialog and stylesheet shortly before the deadline. Only contact campaigns need the form bundle. Blocked imports or an invalid campaign leave the public page usable. Live popups remain outside the server-rendered page markup. The protected preview uses a separate read-only demonstration of the form.

For selected pages, cache invalidation covers both old and new affected paths in both languages. All-page campaigns and uncertain scope use the shared popup tag.

## Pricing and quote requests

The Home teaser, Pricing cards and legacy plans use [one projection](../../apps/public-website/src/components/widgets/pricing-plan-view.ts). Home respects the selected plan order and displays up to three cards. Plans supply their descriptions, features, limits and modules from the public pricing collection. Each module can reference a Media Library image through `iconMediaId`. The card shows a standard icon if the image is unavailable.

| Plan type       | Card behavior                                                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REQUEST_QUOTE` | The default for existing and new plans. Localized quote copy and a request action replace the price, discount and billing details. An enabled trial action resolves through a managed link. |
| `FIXED`         | Shows a monthly amount or a monthly equivalent with the annual total.                                                                                                                       |
| `STARTING_FROM` | Labels the monthly amount and any annual total as starting prices.                                                                                                                          |

Only priced plans respond to billing changes. An all-quote selection hides the billing switch, promotional countdown and billing note. Section headings, explanatory steps and FAQs remain independently editable CMS content. Review that copy in both languages when changing pricing policies.

The quote action on Home and Pricing is a button that opens a native dialog without starting page navigation. Browsers with declarative dialog commands can open the shell before React attaches. The [form](../../apps/public-website/src/components/interaction/pricing-quote-form.tsx) loads on intent or activation. When JavaScript is disabled or the form chunk fails, a separate link leads to the first published, reachable Contact page if the public bootstrap supplies `contactPageId`.

The country selector searches both localized names and ISO codes locally. It uses system flag emoji where supported and a two-letter badge otherwise. Only a valid ISO selection enters the request. The form also submits the selected plan ID, optional module IDs, full name, email, phone, company name, integer team size and an optional message. It uses the shared service-request endpoint and CAPTCHA when enabled. The server selects the request type. Preview mode performs local validation only.

Pricing keeps the hero and first card in the initial layout. Subsequent stacked cards and lower sections use automatic content visibility with estimated heights until the browser measures them. The full CMS markup stays in the server response. Test scrolling, focus, and the raised plan badge when changing the grid.

An unchanged retry within the same form reuses the UUID even after CAPTCHA refresh. Editing the submitted data or completing the request renews the key. Success displays the returned request reference. Keep form data and references out of analytics. Verify the bilingual cards, keyboard flow and simulated retry in [the Pricing browser suite](../../tests/e2e/public-pricing.spec.ts).

## Rendering and presentation

Shared schemas validate theme, header, navigation metadata, section configuration, media, and public form data. Renderer keys are technical contracts; visual variants use allowed presentation presets. Add a new variant by updating its schemas, registration, editor, public renderer, and tests together. Do not add route-specific arbitrary style or script fields to the standard section model.

Managed text preserves intentional line breaks. Safe emphasis uses exact, non-nested `<highlight>...</highlight>` markers parsed as managed text, with the global Secondary token. Slash-separated square-bracket groups provide synchronized rotating phrases. These markers are not HTML entry points. Managed descriptions use the allowed formatting and safe-link rules.

The current semantic layout classes are compact `<600`, medium `600–839`, expanded `840–1199`, large `1200–1599`, and extra-large `>=1600` CSS pixels. Shared `contentMaxWidth` aligns the header, footer, and contained sections. Use logical CSS for Arabic RTL and English LTR. Mirror directional controls when appropriate; preserve the orientation of product images, charts, logos, QR codes, and store badges.

The existing Custom Code Block is an isolated exception with its own validation and sandbox document. It must never inject author code into the parent page. See [Security](security.md).

### Split sections

Checklist Split (`benefits/mediaSplit`), Numbered Split (`benefits/editorialFeature`) and Logo Orbit (`logo_grid/integrationsOrbit`) share a column ratio, gap and vertical spacing. From 840px, `config.presentation.swapSides` reverses each preset's default visual order. The map starts on the leading side and the two other presets lead with text. Compact and medium layouts keep the text first. Only Numbered Split shows the title rule by default. Set `config.presentation.showHeadingUnderline` to override it.

Checklist rows use the shared icon gallery's `iconKey`, with a wavy check as the fallback. Only Checklist Split renders the rows. Old Numbered Split snapshots retain their data. The particle effect paints individual particles over the section's fill. Setting `config.sectionBackground.decorations` to an empty array removes the effect without changing the fill.

Logo Orbit resolves `config.hubMediaId` from the Media Library, then the Branding favicon, then the local favicon. Each language can override the displayed `hubText` with up to 120 characters including managed emphasis markers. The default is `Tasked<highlight>in</highlight>`. Keep names short. The center shows up to two lines and exposes the complete name in the graphic's title. The separate `hubLabel` names the graphic for assistive technology. Each node uses its selected image if available and falls back to the chosen icon. Row identity, order and icon selections stay synchronized across locales.

### Section paint

The renderer reads [structured section backgrounds](page-builder.md#independent-section-backgrounds) at the view model boundary. `SectionShell` and the legacy Block boundary apply the same fill and decorative layers in the public HTML and editor preview. The original renderer owns any layer without an override. Authored colors are explicit in both appearance modes. No new style is injected into the sandbox document.

Patterns are decorative, ignore pointer events and remain visible without JavaScript. Only an enabled, visible effect can start its motion controller. Reduced motion keeps the static pattern. Keep each new effect in the shared registry and both localized galleries, verify its static and animated states, and regenerate public style assets when changing a family stylesheet.

### Blog layout

The Blogs index uses a hero, a Featured Article carousel, an Article Grid and a CTA. The grid owns search, category and tag filters, results and pagination. The carousel reads published featured posts. A zero limit or an empty selection omits the carousel on the public site and leaves an explanation in the editor. The index and article CSS families both import `blog-layout.css` to increase horizontal padding within blog sections while respecting the configured content width. Keep the shared header, footer and other page families on their existing gutters.

### Blog Post V2

For a `BLOG_POST` Page, the default `inner_hero` and `blog_post_content` snapshots render the article guide. The renderer selects the linked post by Page ID. The index, unrelated hero presets and Page routes retain their own behavior. Both the public shell and the Admin preview select the `blog-detail` CSS family. Run `corepack pnpm --filter @taskedin/public-website build:styles` after changing its source CSS.

The hero takes its localized title from the Page and summary from the post. An explicit section title, introduction or image overrides that value for the header alone. The linked record supplies the category, author, publication date, reading time, tags and default cover. A missing cover leaves a text-only introduction. Category and tag links target the localized parent index and apply the matching filter. When a linked value is absent, existing section metadata can supply a fallback.

The article renderer sanitizes each text segment and derives up to 40 entries from its level-two and level-three headings. Anchors include the section and segment identifiers so headings stay distinct across images. Without headings the text occupies a single column and the optional copy control follows the body. Missing images omit the figure and caption while retaining the following prose. The [section contract](page-builder.md#blog-post-sections) and [Admin workflow](admin-dashboard.md#editing-a-blog-article) describe the editable fields.

The initial document contains the text, approved media and heading links. The browser tracks the active heading, progressively reveals new paragraphs, and adds subtle image movement for a fine pointer. Reduced motion and the site motion switch disable movement. Copy uses the current origin and localized path, excluding query parameters and fragments. The clipboard control is unavailable without browser support and disabled in the editor.

The common `SiteFooter` and `shell.css` own the full footer, including the home layout and hover behavior. No route family needs to import Home styles. Content, destinations and ordering remain managed through the shared footer settings.

#### Article delivery

The public route emits `BlogPosting` structured data for the linked post. The localized excerpt supplies a plain-text description. The cover comes from the resolved Media Library item. Missing values are omitted. The canonical URL uses the configured default language, and the article language tracks the current route. Serialize structured data with `serializeJsonLd` so text from the CMS cannot close the script element.

The editor selection overlays and preview frame styles load through `app/admin-preview/preview.css` on the preview route. Public pages retain the shared heading scale rules in `app/globals.css`. Check the CSS requests on a production build when extending the shared shell. An extra render-blocking sheet can delay discovery of the article styles on mobile.

Article covers use eager, high-priority image loading. Inline figures stay lazy. Both prefer responsive sources provided by the CMS. Without variants, an immutable PNG or JPEG under `/uploads/public-design/` with a 64-character checksum can use a responsive WebP source generated by Next. The original file remains the picture fallback. Editable library paths, external media, query strings and other formats retain their normal delivery so an in-place replacement cannot be obscured by a new optimization cache.

The local optimizer reads the configured media proxy, including its bucket prefix. Where the gateway normally routes uploads to the API, the public build uses the configured API proxy origin for the internal read. Only the existing brand mark and public design assets are eligible for optimization. The cache is capped at 48 MiB. Validate the selected image, original download count, cache behavior and both languages on a production build.

The Home hero decorations, feature wheel, solution tabs, card carousel and capability selector use the shared server-rendered client island loader. A Blog listing can hydrate its carousel without adding that code to every article on the catch-all route. Keep runtime imports behind the loader and preload the matching modules in synchronous static-markup tests. Header, submenu, language and footer navigation links use click-time routing. This keeps opening a menu or viewing a page from spending the route resolver's request budget on every linked destination. The loading dots crossfade their two colors using opacity while preserving the movement and pause when hidden.

The article uses single flexible grid tracks below the desktop breakpoints. On mobile the browser can skip layout of the closed navigation tree before hydration. With discrete transition support the tree stays skipped after hydration while closed, keeping hidden links out of viewport prefetch. The drawer becomes renderable on opening and stays renderable through its exit fade. Keyboard focus must expose the complete server-rendered menu even when JavaScript is disabled. Opening the enhanced drawer reuses unchanged link branches. The navigation component receives only the brand, header, labels and navigation data. Keep the footer and navigation visible in server HTML without relying on a streamed replacement script.

Mobile article paragraphs, lists and quotations use remembered intrinsic sizes when offscreen. Headings stay measurable. A fragment target or focus in the article body or a sibling following the main element restores natural sizing so native jumps account for all preceding text. The reading tracker checks the selected heading again when its animation ends. Keep its allowance for the heading entrance translation in sync with `article-enter`. Test the final contents link with touch, reduced motion and JavaScript disabled.

The stacked mobile footer reserves space for the download area, navigation groups and legal links separately. Browsers supporting `content-visibility: auto` can skip offscreen groups until needed and remember their rendered sizes. The estimates are initial layout hints only. Keep natural sizing for edited content and verify that keyboard focus reaches links in offscreen groups.

For mobile interaction checks, compare repeated cold-browser Lighthouse runs per locale on the same built article under identical throttling. Record median Total Blocking Time alongside layout work, LCP and CLS. Check taps separately on the drawer and article contents links. The no-JavaScript test in `tests/e2e/public-blogs.spec.ts` covers keyboard access and the footer.

## Appearance and motion

Public appearance preferences are `light`, `dark`, and `system`, stored in `taskedin.public.color-scheme.v1`. Missing or invalid values resolve to System. Server-rendered `data-public-color-scheme` provides the initial contract. This preference is independent of the Admin setting.

CMS theme settings remain the Light authoring source. Dark/System use engineering-owned semantic colors and effects without additional Branding fields. Product media is never inverted. Sandboxed Custom Code retains its isolated color policy.

Appearance changes progressively enhance with a 550ms circular View Transition from the control origin. Reduced-motion preferences, unsupported browsers, unchanged effective palettes, and transition failure apply the mode immediately. Other motion also respects reduced motion. Essential content and navigation must remain usable before hydration or without JavaScript.

Device Hero starts its entrance from server-rendered timing variables. CSS applies the compact duration and viewport travel factors before the motion controller mounts. The controller adopts the revealed state without replaying the entrance. When Device Hero is the first section, the initial loader starts its stair exit as soon as the hero markup is available, independently of the window load event. The CMS loader preference and ordinary navigation lifecycle still apply.

The pre-paint motion bootstrap releases other hidden content after three seconds if hydration has not taken ownership. Later section motion remains available. `data-motion-controller-ready` records observer initialization independently of the pre-paint marker. Home cards with numeric pricing reserve space for both billing periods while exposing one active, animated price counter. The inactive presentation provides static sizing hidden from assistive technology so billing changes preserve card and action positions.

## SEO and metadata

Metadata combines the managed Page title, `seoJson`, `ogJson`, localized canonical fields, Branding defaults, and resolved media. Canonicals and external URLs pass shared sanitizers. Public pages generate localized alternates, breadcrumbs, and relevant structured data from their actual content. Do not claim a published schema entity, canonical URL, or legal identity that the CMS has not supplied.

`sitemap.ts` emits indexable routes only when the Page and every ancestor are available in that locale. It uses the CMS site URL, falling back to configured site location. The robots handler excludes administrative/API/preview paths and includes the sitemap unless disabled in settings. Its current rules are generated in code; the presence of a stored `robotsTxt` field does not mean arbitrary text is served verbatim.

The application also supplies a web manifest, icon metadata, and an optional security contact response. Staging indexing restrictions belong at the deployment/gateway boundary as well as in page metadata.

## Fetching and performance

Server-side API requests use an absolute internal base. Browser forms use same-origin API paths. Outside development, content fetches revalidate after 60 seconds. Collection requirements avoid loading irrelevant data for every page. Public projection and media validation avoid emitting private storage configuration.

For resolved Home document requests, the proxy hints the generated Home stylesheet through a preload response header. Route transitions and other pages keep their existing resource selection. The first section participates in initial layout even when JSON-LD precedes it. Subsequent Home sections retain automatic content visibility.

When Device Hero is the first active section, its native backdrop emits a preload link from the same validated media selection used by the picture. For a single source, React moves the link to the document head. For responsive media, the hint points only to the preferred source set at the picture's display size. The loader mark has low fetch priority. The device images retain their eager loading and reserved dimensions.

On direct Arabic Home visits, the production layout preloads the three local Noto Sans Arabic files needed for the first text, digits and symbols. The server reads the compiled font declarations once per process and only accepts hashed Next font URLs. If those artifacts are unavailable, normal font discovery still works. English and inner pages keep the standard loading order so extra font requests do not compete with render-blocking CSS.

The nonce-protected Arabic Home script requests the same subsets together through the Font Loading API. The adjusted fallback remains visible while they load. Completion, failure or a four-second timeout releases the temporary font variable. The preload links work independently of this script.

Hero decorations, the wheel, tabs, carousels and capability selectors render their content on the server and hydrate within independent React boundaries. For direct visits with a leading Device Hero, the wheel, tabs, carousels and selectors can wait until a section comes within 640 pixels of the viewport or the visitor interacts. Hash navigation and editor previews bypass the wait. If a deferred import and its retry fail, the initial content remains available and a new input or reconnection can resume loading. Check this behavior on a production build with the carousel chunk temporarily blocked.

On compact screens, the Card Wheel grid reserves its rows while the browser skips distant card interiors. On approach the wheel restores the full card layout before measuring sticky positions. In browser tests, scroll to the server-rendered wheel or tabs before waiting for the interactive state.

React can stream completed content into hidden containers that require a script to move them into their sections. Card Wheel and Tabbed Slides therefore serve their static lists in `noscript` outside the streaming boundaries. These lists use the same card panels and solution content, with the first image of each solution. Browsers with scripting enabled continue to use the interactive components.

The particle and gravity canvases keep the static pattern visible until the first successful draw. Their drawing modules load only when visibility and motion policy allow playback. Leaving the section cancels pending activation. A failed import can retry on reconnection or when the section enters view again.

Internal CTA links resolve known legacy slugs through the page catalogue before rendering. This avoids prefetch redirects while retaining query strings, fragments and explicit language choices.

The gravity background keeps the static pattern for the first 112 pixels of entry, capped at a quarter of the viewport height. It then uses the usual 100-pixel approach margin on repeat visits. It caches the resting star glows on a small canvas, draws dynamic glows for pointer interactions and stops its animation loop outside the viewport. The hero wave grid paints from the first observed size and reuses the static background until its first successful draw.

The public build prepares content-addressed style assets served with immutable caching. Do not edit generated style manifests directly. Check actual document size, transferred scripts, LCP, layout shift, and interaction behavior after composition changes. See [Testing](testing.md) for the implemented measurement commands.

Relevant source: [route renderer](../../apps/public-website/src/app/public-route-page.tsx), [proxy](../../apps/public-website/src/proxy.ts), [API client](../../apps/public-website/src/lib/api-client.ts), [widget registry](../../apps/public-website/src/lib/widget-registry.ts), [localization](../../apps/public-website/src/lib/i18n.ts), and [metadata](../../apps/public-website/src/lib/seo.ts).
