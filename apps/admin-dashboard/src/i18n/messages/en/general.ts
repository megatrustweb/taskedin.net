export const enGeneralMessages = {
  "general.landingPage": "Opening page",
  "general.landingHint":
    "Choose which published page opens when visitors use the main address. Both languages must be available.",
  "general.originalHome": "Original homepage",
  "general.restoreHome": "Use original homepage",
  "general.pathOwner":
    "The root redirects temporarily to the selected page. Edit a page’s slug in its page editor. If a destination disappears, the original homepage opens.",
  "general.openRoute": "Open page",
  "general.expiredPage":
    "The saved page is unavailable. Choose a replacement or restore the homepage.",
  "general.routesUnavailable": "Could not load published paths. Refresh to try again.",
  "general.indexedPaths": "Eligible addresses",
  "general.morePaths": "Show more paths",
  "general.useSeoDefaults": "Use Taskedin defaults in both languages",
  "general.events": "Events sent by this site",
  "general.events.views": "Page views",
  "general.events.actions": "Buttons, pricing plans and campaigns",
  "general.events.forms": "Form results and leads",
  "general.events.downloads": "App stores and company profile downloads",
  "general.events.engagement": "Scroll milestones, tutorials and help links",
  "general.eventInfo":
    "Only the enabled provider receives events. Review page history tracking in GA4 and container triggers in GTM to avoid duplicates.",
  "general.privateAdmin": "Admin dashboard",
  "general.privateHelp":
    "Crawling is disabled for the entire staff site. Its sitemap contains no private routes.",
  "general.openAdminFile": "Open dashboard file",
  "general.legacyDescriptions":
    "Clear previous footer and SEO description overrides. Use localized descriptions as fallbacks.",
  "general.title": "General",
  "general.restricted": "You do not have access to these settings.",
  "general.siteInfo":
    "Choose the language served at the root URL. Other languages keep their own prefix.",
  "general.loader": "Show the branded page loader",
  "general.maintenance":
    "Visitors will see a temporary notice in place of public pages. The admin stays available.",
  "general.confirm": "Apply changes to the live site?",
  "general.confirmImpact":
    "This changes how visitors and search engines reach the website. Review the settings before continuing.",
  "general.identity": "Brand identity",
  "general.design": "Colors and typography",
  "general.assets": "Brand assets",
  "general.mediaHint": "Choose an image or document from the media library.",
  "general.primaryLogo": "Primary logo",
  "general.secondaryLogo": "Footer logo",
  "general.lightLogo": "Light theme logo",
  "general.darkLogo": "Dark theme logo",
  "general.favicon": "Browser icon",
  "general.image": "Default sharing image",
  "general.pdf": "Company profile",
  "general.profileHint": "Used when a footer profile link has no custom file.",
  "general.englishFont": "English body font",
  "general.buttonRadius": "Control corner radius (px)",
  "general.sample": "Preview button",
  "general.preview": "Preview",
  "general.routes": "Entry paths",
  "general.siteUrlHelp":
    "The public address sets the domain for search, sharing and QR codes. Use HTTPS in production. Admin requests and media stay on the current domain. The server controls internal connections.",
  "general.seoInfo":
    "Each page keeps its own search text and images. These settings supply a title format and a description when a page has none.",
  "general.titlePattern": "Title format",
  "general.patternHint":
    "Use {title} for the page title and optionally {brand} for the brand. Leave blank to keep the site format.",
  "general.defaultDesc": "Default search description",
  "general.example": "Page title",
  "general.brand": "Brand",
  "general.sitemapEnabled": "Include indexable pages in the sitemap",
  "general.sitemapInfo":
    "The sitemap contains published pages and their available translations. Drafts, private previews and pages marked noindex are excluded. Disabling it removes all entries and the robots.txt reference.",
  "general.robotsInfo":
    "Enter one path per line. The rules apply to all crawlers. Admin, API and preview paths are always excluded.",
  "general.extraPaths": "Additional paths to exclude",
  "general.crawlNone": "Block crawling of the entire site",
  "general.invalidPaths":
    "Use paths beginning with / only. Enter up to 64 paths without URLs, comments or custom directives.",
  "general.legacy":
    "Review the existing rules. They contain unsupported directives and have not been changed.",
  "general.openFile": "Open current file",
  "general.tracking": "Tracking method",
  "general.auto": "Automatic · use saved IDs, then server defaults",
  "general.off": "Disabled",
  "general.both": "GA4 and GTM",
  "general.ga": "GA4 measurement ID",
  "general.gtm": "GTM container ID",
  "general.analyticsInfo":
    "Use IDs only. Tracking never runs in editor previews. Disabled mode also turns off fallback tracking from server settings.",
  "general.duplicate":
    "If GTM already loads this GA4 property, choose GTM alone to avoid counting visits twice.",
  "general.invalidId":
    "Check the required IDs. Use G- followed by letters and numbers for GA4 and GTM- for Tag Manager.",
  "general.sync": "Changes apply to the selected settings across the public website.",
  "general.search": "Search names, keys or URLs…",
  "general.linkHint":
    "Use a unique key that starts with a letter. Use letters, numbers, underscores or hyphens. The key cannot be renamed after creation.",
  "general.keyUsed": "This key is already in use.",
  "general.archive": "Archive this link?",
  "general.archiveNotice":
    "Buttons and menus using this destination may disappear until you reactivate the link. References are preserved.",
  "general.linkUpdate":
    "Updating this destination changes every connected button, menu and footer link.",
  "general.linkRequired": "An active link requires a valid HTTP or HTTPS URL.",
  "general.unavailable": "Could not load the saved settings.",
  "general.patchUnavailable":
    "The server rejected the settings update method. Ask your hosting administrator to check PATCH support.",
  "general.urlInvalid":
    "Use a site and Admin origin without a path. End the API address with /api/v1. Use HTTPS on deployed sites. Remove credentials, queries and fragments."
} as const;
