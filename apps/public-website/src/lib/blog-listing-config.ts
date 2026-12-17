import { asObject } from "./i18n";
import type { PublicPage, PublicPageWidget } from "./types";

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
    pageSize: articlePageSize(asObject(grid?.config).pageSize),
    selectedBlogPostIds
  };
}
