# General settings

The Site Settings group opens General, Header and Footer in that order. `/general` selects the first tab the current staff account can read. Each tab has an address under `/general/<tab>`. Existing `/settings/<tab>` bookmarks render the same editor. The header and footer retain their visual editors under `/site/header` and `/site/footer`.

| Tab              | Admin permission pair                         | Data and public behavior                                                                                                                                                                          |
| ---------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `branding`       | `branding.read`, `branding.write`             | Names, descriptions, logo variants, browser icon, social fallback image, company profile fallback and structured theme tokens. Selecting files also needs `media.read`.                           |
| `site`           | `settings.read`, `settings.write`             | Default language, landing page, addresses, page loader and maintenance notice. The default language has no prefix. API and admin addresses cannot rewrite server proxies.                         |
| `external-links` | `external_links.read`, `external_links.write` | Search, filter, sort, create, edit and archive managed destinations. Active destinations require a valid public HTTP(S) URL. The stored key stays stable for block, header and footer references. |
| `seo`            | `settings.read`, `settings.write`             | Independent Arabic and English title formats and fallback descriptions. A format must include `{title}` and may include `{brand}`. Empty formats retain the built-in title rules.                 |
| `sitemap`        | `settings.read`, `settings.write`             | Generate `/sitemap.xml` from published indexable pages with reachable locale paths and alternates. Disabling returns an empty sitemap and removes its robots reference.                           |
| `robots`         | `settings.read`, `settings.write`             | Add up to 64 distinct excluded paths to `/robots.txt`. The renderer owns the agent, reserved paths and sitemap location. The root exclusion removes the competing root allow rule.                |
| `analytics`      | `settings.read`, `settings.write`             | Choose automatic, off, GA4, GTM or both. Explicit providers require valid IDs. Automatic can use the existing public environment fallbacks. Off suppresses those fallbacks.                       |

## Core addresses

Open `/general/site` with `settings.read`. Editing also requires `settings.write`. In **Core settings**, use the published site addresses for the target environment.

| Field           | HTTPS example                    | Effect                                                                                       |
| --------------- | -------------------------------- | -------------------------------------------------------------------------------------------- |
| Public site URL | `https://www.example.org`        | Public base for generated links, discovery metadata, locale alternates and QR destinations.  |
| Admin URL       | `https://admin.example.org`      | Published dashboard address. Configure the matching trusted Admin origin separately.         |
| API URL         | `https://www.example.org/api/v1` | Published API address. Browser traffic continues to use the current application's `/api/v1`. |

```mermaid
flowchart TD
    Staff[Authorized editor] --> Save[Save Core settings]
    Save --> Version{Current record version?}
    Version -->|No| Reconcile[Keep draft and reconcile]
    Version -->|Yes| Store[Validate and commit with audit]
    Store --> Model[Refresh public bootstrap]
    Model --> Links[Generated links and metadata]
    Operator[Host configuration] --> Trust[DNS, TLS, proxy and trusted origins]
    Trust --> Browser[Same-origin API and uploads]
```

Use absolute HTTP or HTTPS addresses with no credentials, query or fragment. Public and Admin fields take origins only. The API field includes `/api/v1`. Use HTTPS and reachable hosts in deployed environments. The API normalizes a trailing slash. See [address validation](../../packages/shared-types-validation/src/site-addresses.ts) and [settings projection](../../apps/backend-api/src/settings/site-settings.ts).

On read, an unset or legacy loopback public value can fall back to `PUBLIC_SITE_URL`. Supply it to the API and Next.js applications. If the stored Admin address is missing or invalid, the editor uses `ADMIN_SITE_URL`. In staging and production, a missing or invalid published API address defaults to the public origin plus `/api/v1`. A previous nonlocal staging domain remains a valid address, so explicitly replace it during a production cutover.

When an editor changes the public origin and leaves the API field untouched, the [Admin save handler](../../apps/admin-dashboard/src/features/general/site-data.ts) clears an API value derived from the old public origin. The next read in staging or production uses the new origin plus `/api/v1`. An independently configured API host stays in place. Direct API clients must supply the current `expectedUpdatedAt` for changes to existing address settings.

The dashboard cannot reconfigure DNS, server-side API discovery, CORS, authenticated cookie checks, mail links or trusted preview origins. Coordinate infrastructure changes through [the gateway checklist](production.md#gateway-routing). Existing managed external destinations and approved CDN URLs have their own owners. Check them separately after a domain change.

**Verify a save.** Confirm the `PATCH /api/v1/settings/site` response in the browser and read the editor back. Compare `/api/v1/public/bootstrap`, the rendered canonical link, `/robots.txt` and `/sitemap.xml` on the public host. Allow for [cache refresh](architecture.md#runtime-and-cache-boundaries).

| Save result                              | Investigation                                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP 400 with `INVALID_SITE_ADDRESS`     | Inspect the reported `field`. Check the host, HTTPS requirement and path. An API base needs the version suffix.                                                                 |
| HTTP 401 or 403                          | Verify the session, permission and trusted Admin origin. Check the proxy's forwarded scheme and cookie handling.                                                                |
| HTTP 409                                 | Preserve the draft, fetch the latest record, compare changes and reconcile before resubmitting.                                                                                 |
| HTML response, HTTP 405 or gateway error | Verify that the Admin host forwards the request to the API with the original path and method. Match the request to [System logs](system-operations.md#service-status-and-logs). |

## Persistence and validation

Address changes require the current `expectedUpdatedAt` value. Site and Admin addresses use HTTP(S) origins. The API address includes the exact `/api/v1` path. Staging and production require HTTPS and reject loopback addresses. Saved site addresses drive published links and search previews. Staff requests use the Admin origin's `/api/v1` proxy, and unpublished content goes only to the trusted preview origin configured by the server. Without that origin the embedded preview stays blank. Legacy loopback upload links resolve through the current site's `/uploads/` route.

Admin calls use the existing `/api/v1/settings/site`, `/branding` and `/external-links` resources under the settings controller. The UI sends only the current group's fields and submits the last read `updatedAt` as `expectedUpdatedAt` on edits. A stale write returns HTTP 409 and the editor keeps unsaved changes. Reload and reconcile before retrying. The service validates input, records audit events in the write transaction and expires the public bootstrap cache after a successful write. The admin uses a versioned archive update for links.

The existing `SiteSettings.settingsJson` stores the allowlisted `seo` object, `landingPageId`, `analyticsEvents` and `analyticsMode`. Unknown persisted fields are left intact. Neither the raw JSON nor private addresses or staff identifiers belong in public responses. New fields need validators and a projection test. Structured theme updates preserve other tokens. Header configuration stays with the header editor. The separate localized-description option clears legacy description overrides so the editor can manage localized text in one place. The SEO preset populates both independent descriptions and title formats in the draft. Individual page overrides retain precedence.

See [Branding, colors and typography](admin-dashboard.md#branding-colors-and-typography) for palette inheritance, typography, scoped resets and dashboard updates.

## Root routing and search discovery

General → Site previews both locale roots against a searchable tree of published pages. Picking a landing page requires a current version, confirmation and published, reachable ancestor paths in both languages. The API stores its ID. Each root request resolves that ID to the current localized slug, returning a temporary 307 that preserves the query string. Missing pages, unpublished ancestors and conflicts with explicit redirects fall back to normal root resolution. Restoring Home clears the ID. This leaves page purposes, content and all existing slugs intact.

The public sitemap and admin preview share a URL projection. Only reachable, indexable, distinct localized paths appear. Redirected home roots and paths covered by robots exclusions are omitted. Each URL includes reciprocal alternate links, an x-default when the default locale is eligible, and the recorded modification date when available. A failed page tree read surfaces an error so the crawler can retry. Maintenance mode suppresses the sitemap and blocks crawling. Exclusions accept path prefixes, `*` and terminal `$`. They cannot add external sitemaps or custom agents. Admin serves a disallow-all robots file, an empty sitemap and noindex headers for staff routes. Access control remains mandatory regardless of crawler rules.

## Public behavior

The shell selects a light logo or the primary fallback for the header, a separate dark variant where available, and the secondary logo or header fallback for the footer. Dark mode follows the visitor's explicit or system preference. The company profile PDF is a fallback for a configured footer action whose selected file is missing. An omitted footer action remains hidden. Individual section assets and authored page metadata retain precedence over defaults.

The system Maintenance block is configured under General → Site. The single block takes over the whole public route, so it is independent of the page template and the Blocks Library. Staff can edit the bilingual status, heading, formatted message and retry label before enabling the switch. The retry action makes a fresh request to the same path. Saving a change to the switch requires confirmation. Resetting block content leaves the switch untouched.

The Visual Section editor uses the same trusted preview bridge and responsive viewports as Header and Footer. The iframe receives the validated maintenance draft only. Editing an incomplete field uses its default for preview while saving still requires a valid bilingual record. Retry and managed links stay inside preview. The CMS not-found page and download chooser use the same maintenance notice without changing their response contracts.

The optional countdown accepts a local date and time in the editor's time zone. The API stores the estimate as ISO UTC with millisecond precision in `SiteSettings.settingsJson.maintenanceBlock`, alongside the version 1 allowlisted content. The editor supplies `expectedUpdatedAt`. Existing records without the block use localized defaults. The public response includes the settings only during maintenance. Visitors see the absolute estimate in UTC before hydration and local time afterwards. The digits pause in background tabs and disappear with the estimate at expiry. An estimate does not reopen the site. An editor must turn off maintenance mode when work finishes.

A maintenance setting projects a temporary visitor notice. Public pages render a localized notice and noindex metadata with a normal HTML response. This is a presentation control. It does not stop the API, enforce access restrictions or change server response codes. Staff tools remain available. Robots exclusions likewise provide crawler instructions and cannot replace access controls.

## Analytics

Public analytics accepts validated provider IDs. The shell omits provider scripts in editor previews, during maintenance, when disabled, or when all event groups are deselected. Missing event preferences retain all groups for existing configurations. The bridge sends events to the selected GA4 and/or GTM channel. Its parameter allowlist excludes form values, destination URLs, search terms, query strings and fragments. The location uses the public origin and path. Referrer detail is limited to the origin.

| Group      | Site events                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Views      | One explicit `page_view` per pathname change, with automatic GA4 page views disabled in the site tag                            |
| Actions    | Tracked CTA and navigation actions plus `navigation_click` for untagged HTTP links                                              |
| Forms      | Service requests, pricing quotes and popup lead submissions with success or failure outcomes and one `generate_lead` on success |
| Downloads  | App stores and company profile downloads                                                                                        |
| Engagement | FAQ and tutorial events and one `scroll_depth` per 25%, 50%, 75% and 90% threshold on a page                                    |

If GTM already dispatches GA4 events, choose GTM alone. Check provider-side history tracking, enhanced measurement, consent and container triggers separately before activating a production provider. The event group controls govern the site's own dispatches. They cannot change a remote container or its tags.

## Public form verification

Security controls Cloudflare Turnstile for public service requests and pricing quotes. Popup lead forms have a separate submission path. Staff need system write permission and the security policy confirmation to change the optional setting. `CAPTCHA_ENABLED=true` forces protection regardless of the stored preference. Otherwise an administrator can opt in after the operator configures the Turnstile site key, secret, hostname and action on the API. Configuration presence does not verify provider acceptance.

Changing policy refreshes public settings. The API checks the current requirement on each submission, then validates the single-use token with the provider and checks the configured action and hostname. Public settings contain only the site key, action and provider when enabled. If credentials disappear while protection is required, the API rejects submissions and the form shows an availability warning. Restore the server configuration or turn off optional protection to recover. Provider script failures and expired challenges offer a retry without clearing form data.

## Verification

Run the site configuration tests under shared validation, settings and public projection tests under the API, General and sidebar tests under the admin, and the public SEO, sitemap, robots, shell and analytics tests. Exercise both UI languages with a read-only and a writable staff fixture. Verify stale-write conflict handling, confirmation for routing changes and versioned link archive operations. No schema migration or reseeding is required.
