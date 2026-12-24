import { asObject } from "./i18n";
import type { PublicPage, PublicPageWidget, SupportedLanguage } from "./types";

export const relatedArticleLimit = 3 as const;

function integerConfig(value: unknown, fallback: number, minimum: number, maximum: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) ? Math.min(maximum, Math.max(minimum, parsed)) : fallback;
}

export const featuredPostLimit = (value: unknown) => integerConfig(value, 3, 0, 6);
export const articlePageSize = (value: unknown) => integerConfig(value, 6, 1, 24);

function listingPreset(widget: PublicPageWidget) {
  return asObject(asObject(widget.config).presentation).preset;
}

export function blogListingConfig(page: PublicPage) {
  const listings = (page.widgets ?? []).filter(
    (widget) => widget.widgetDefinition?.key === "blog_listing"
  );
  const active = listings.filter((widget) => !widget.status || widget.status === "ACTIVE");
  const grid = active.find((widget) => listingPreset(widget) === "blogsIndex");
  const featured = active.filter((widget) => listingPreset(widget) === "blogsFeatured");
  // Before the split, the grid snapshot also owned the rail. An explicit
  // featured section takes precedence, even when hidden or set to zero.
  const combined =
    grid &&
    !listings.some((widget) => listingPreset(widget) === "blogsFeatured") &&
    ("featuredLimit" in asObject(grid.config) ||
      "featuredLabel" in asObject(grid.contentAr) ||
      "featuredLabel" in asObject(grid.contentEn))
      ? grid
      : undefined;
  const home = active.find(
    (widget) => !listingPreset(widget) || listingPreset(widget) === "default"
  );
  const config = asObject(home?.config);
  const filters = asObject(grid?.config);
  const selectedBlogPostIds = Array.isArray(config?.selectedBlogPostIds)
    ? [...new Set(config.selectedBlogPostIds)]
        .filter(
          (value): value is string =>
            typeof value === "string" &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
        )
        .slice(0, 3)
    : [];

  return {
    combinedWidgetId: combined?.id,
    featuredLimit: Math.max(
      0,
      ...(combined ? [combined] : featured).map((widget) =>
        featuredPostLimit(asObject(widget.config).featuredLimit)
      )
    ),
    hasGrid: Boolean(grid),
    hasRelated: active.some((widget) => listingPreset(widget) === "blogsRelated"),
    searchEnabled: filters.searchEnabled !== false,
    categoriesEnabled: filters.categoriesEnabled !== false,
    tagFilterEnabled: filters.tagFilterEnabled !== false,
    pageSize: articlePageSize(asObject(grid?.config).pageSize),
    selectedBlogPostIds
  };
}

export function blogPostRequest(
  pageId: string,
  language: SupportedLanguage,
  settings: ReturnType<typeof blogListingConfig>
) {
  return {
    featuredLimit: settings.featuredLimit,
    language,
    pageId,
    pageSize: 1,
    ...(settings.hasRelated ? { relatedLimit: relatedArticleLimit } : {})
  };
}

// A stale URL must not silently filter a grid whose controls have been disabled.
export function enabledBlogQuery(
  query: { q: string; category: string; tag: string; page: number },
  settings: Pick<
    ReturnType<typeof blogListingConfig>,
    "searchEnabled" | "categoriesEnabled" | "tagFilterEnabled"
  >
) {
  return {
    q: settings.searchEnabled ? query.q : "",
    category: settings.categoriesEnabled ? query.category.slice(0, 200) : "",
    tag: settings.tagFilterEnabled ? query.tag.slice(0, 200) : "",
    page: Math.min(100000, query.page)
  };
}
