# What's new in Taskedin CMS 1.1.0

**Public v1.1.0** · **Admin v1.1.0** · **API v1.1.0** · **Worker v1.1.0**

[Developer guides](index.md) · [Upgrade from 1.0.0](upgrade-1.1.md) · [Content release](content-release.md)

These notes cover changes since 1.0.0. The website and editors use the same stored content. The separate [content release](content-release.md) supplies the selected pages, settings, media, roles and permission grants. Publishing source alone leaves those records on the target unchanged.

## Homepage title and editorial defaults

The homepage title is **تاسكدين - Taskedin** in both languages. Other pages continue to use the configured title pattern. The content package includes localized block names and article text in place of unfinished labels. Unpublished guidance stays in draft. Published policy pages on the production destination keep their live content during the transfer.

### Editorial changes in the private content package

- Home includes refreshed customer logos and testimonials. Contact and FAQs use updated introductory sections and artwork.
- The Features introduction uses separate Arabic and English images showing four product features. The six principles on the About page retain their Arabic and English text and no longer use uploaded icons.
- The About page opens with product screenshots and has nine sections, including a nine-entry illustrated timeline, a five-step example of work after a meeting and ten logos. Cards use larger images and show media icons without an extra background. The closing section supports a different badge image in each language.
- The blog opens with new event photography. Fifteen published articles each end with three recommendations. The separate draft article stays unpublished.
- Pricing cards and the comparison table reflect the revised monthly and annual offers. The comparison can display a different selection from the cards. The promotional and contact popups use updated imagery and calls to action.
- Visitors can preview eligible links with a pointer or keyboard. Internal links show a short page preview. External links show the source domain without opening a third-party page.
- The blog includes product guides and company news in Arabic and English. Related Articles prioritizes shared tags and categories and excludes the current article. Category, tag and search filters work before the visitor scrolls to the footer.
- Contact links to the request form keep visitors on the current page. Decorative logos in the Home introduction disappear if an image fails to load.
- The Admin help icon exposes its localized description to assistive technology. Hints with a formatting example still open the interactive dialog.

## For editors

### Save a working copy before publishing

Move a section in the canvas, duplicate it or hide it. The section list follows the proposed order. Undo and redo remain available while you work. Use **Save as draft** to reopen the working copy later. The published Page or active Template keeps its current composition until **Save and publish** succeeds. A conflict requires review before resubmission.

```mermaid
flowchart LR
    Edit[Edit sections and metadata] --> Preview[Preview staged changes]
    Preview --> Draft[Save as draft]
    Draft --> Resume[Reopen working copy]
    Resume --> Submit[Save and publish]
    Preview --> Submit
    Submit --> Check{Valid and current?}
    Check -->|Yes| Live[Replace published copy]
    Check -->|No| Fix[Keep current publication and review errors]
    Fix --> Edit
```

- **Private preview.** Review the proposed composition and metadata in the public renderer. A private review link carries access to unpublished material. Keep it within the review team.
- **Page and Template editing.** Search for compatible Templates, inspect the expected section count and choose Append or Replace. Editing a Template never silently changes a Page that already used it.
- **Article dates.** Choose a past publication time in the displayed time zone. Leaving a new article undated uses its first publication time. The editor keeps drafts private and rejects future dates. [Review the API contract](api-reference.md#blog-article-dates).
- **Article and Feature content.** Edit longer documents in full screen with one formatting toolbar, ordered media rows and independent Arabic and English text. Search categories and tags separately from article details.
- **Search and sharing.** Check the localized search preview beside the editor. A Page image and its sharing image can differ. The editor shows Arabic URL components in their correct reading order.
- **Block selection.** Search the shared button and icon galleries, work with bilingual section imagery and inspect responsive previews. Visible previews load first. Block defaults apply to future additions.

See [the editor guide](admin-dashboard.md), [Page builder](page-builder.md) and [Feature Detail blocks](feature-detail.md).

### Manage the whole site

| Area              | What editors can change                                                                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branding          | Select palette swatches and gradients, tune typography separately by language, preview assets and reset a single design group before saving.                                                                   |
| Header and footer | Reorder navigation, preview announcement colors and labels, group footer links and choose a managed link, Page or permitted manual destination. Review contact channels and their icons in the footer preview. |
| Maintenance       | Compose a bilingual visitor notice and optionally show a return estimate. The countdown expires independently. An operator must turn maintenance off to reopen the site.                                       |
| Media Library     | Give files readable names and localized descriptions. Existing managed URLs remain usable after a rename. A revised image can receive a new cache key without changing the underlying media identity.          |
| Popups            | Reorder benefits, choose localized artwork and preview the draft before activation.                                                                                                                            |

See [General settings](general-settings.md), [Media](media.md) and [Popups](admin-dashboard.md#popups).

### Publish offers and comparisons

A pricing section can choose which plans appear and in what order. Offer up to five published plans, configure secondary trial actions and choose whether a plan detail heading is visible. Add module artwork, tooltips and links to a Page or approved web address. Edit the comparison groups on the section that displays them.

Before deleting a module, review affected plans and comparison groups. Removing a plan preserves the existing quote snapshot. See [pricing and quotes](public-website.md#pricing-and-quote-requests) and [the database contract](database.md#plans-and-quotes).

## For visitors

- **Finding content.** Blog discovery matches Arabic text by word. Searches offer a way to clear filters in place. Article card titles open the localized article.
- **Exploring the product.** Feature pages support flexible sequences, alternating cards and captioned galleries. The website adapts carousels, artwork, text widths, plan cards and interaction controls to the available space.
- **Getting in touch.** Floating contact options use the configured channel destinations. Contact forms guide the visitor to invalid fields, and the country picker provides a local flag fallback where native flags are unavailable.
- **Loading and navigation.** Responsive image candidates, versioned artwork and deferred off-screen effects reduce avoidable work. Section styles stay scoped across client navigation. Check the [performance procedure](testing.md#performance) on the selected build before drawing conclusions about page speed.

See [rendering and localization](public-website.md) and [third-party notices](third-party-notices.md).

## For administrators and integrators

### Control delivery separately from intake

A contact request, quote or eligible popup lead can be saved when delivery is paused. Under **Forms → Odoo Settings**, staff can manage routing, field mappings, duplicate windows and retries. Separate controls check the connection and activate an approved provider.

By default, identical submissions with new request keys within five minutes reuse the original receipt. Later matches within 24 hours of the first submission count as repeats. Neither case sends a second notification or delivery. Reusing the same request key with different content returns a conflict.

```mermaid
flowchart TD
    Intake[Validated submission] --> Check{Duplicate or repeat?}
    Check -->|Yes| Reuse[Return receipt and track eligible repeats]
    Check -->|No| Save[Persist request]
    Save --> Route{Eligible route and active mode?}
    Route -->|No| CMS[Keep request in CMS]
    Route -->|Yes| Queue[Queue a versioned reference]
    Queue --> Worker[Recheck mode and connection before claiming]
    Worker --> Result{Delivery outcome}
    Result -->|Confirmed| Done[Record receipt]
    Result -->|Retryable| Later[Schedule next attempt]
    Later --> Queue
    Result -->|Uncertain| Inspect[Reconcile before replay]
```

**External delivery requires separate activation.** The supplied production configuration starts with Odoo delivery disabled. Local simulation produces synthetic receipts. A live test lead writes a real CRM record and requires authorization. Review [provider setup](configuration.md#odoo) and [queue recovery](integrations-and-jobs.md#queue-and-recovery).

### Review access before enabling providers

| Capability                         | New permission            | Dependency                       |
| ---------------------------------- | ------------------------- | -------------------------------- |
| Manage write-only Odoo credentials | `odoo.credentials.manage` | `odoo.read`                      |
| Check CRM identity and fields      | `odoo.connection.test`    | `odoo.read`                      |
| Activate or pause Odoo             | `odoo.activate`           | `odoo.read`                      |
| Configure SMTP                     | `system.email.configure`  | `system.read` and `system.write` |

The migration grants these rights to the existing Super Admin role. Review effective grants after applying the selected role definitions. The permission to send a test email remains separate. A saved SMTP profile takes precedence over the server fallback. Keep encryption keys and provider secrets in the destination environment.

See [staff access](administration.md), [email controls](system-security-mail.md), [API reference](api-reference.md) and [Worker](../../apps/background-worker/README.md).
