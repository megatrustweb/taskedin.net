export const publicPresentationWidgetKeys = [
  "hero",
  "inner_hero",
  "feature_detail_hero",
  "problem_solved",
  "rich_text",
  "policy_rich_text",
  "cards_grid",
  "how_it_works",
  "benefits",
  "media_gallery",
  "feature_listing",
  "app_store_links",
  "pricing_teaser",
  "pricing_plans",
  "comparison_table",
  "logo_grid",
  "blog_listing",
  "onboarding_videos",
  "company_profile_download",
  "contact_info",
  "service_request_form",
  "faq_accordion",
  "cta_banner"
] as const;

export type PublicPresentationWidgetKey = (typeof publicPresentationWidgetKeys)[number];

export function isPublicPresentationWidgetKey(value: string): value is PublicPresentationWidgetKey {
  return (publicPresentationWidgetKeys as readonly string[]).includes(value);
}

export const publicPresentationLayouts = [
  "default",
  "stack",
  "split",
  "grid",
  "carousel",
  "tabs",
  "columns"
] as const;
export const publicPresentationAlignments = ["start", "center", "end"] as const;
export const publicPresentationMediaPositions = [
  "none",
  "start",
  "end",
  "top",
  "bottom",
  "background"
] as const;
export const publicPresentationDensities = ["compact", "comfortable", "spacious"] as const;
export const publicPresentationHeadingScales = ["default", "compact", "large"] as const;

export const deviceHeroGroups = ["benefits", "trustpilot", "evidence"] as const;
export type DeviceHeroGroup = (typeof deviceHeroGroups)[number];

/** Keep hidden positions and the old two-group preference on unedited snapshots. */
export function deviceHeroOrder(config: Readonly<Record<string, unknown>>): DeviceHeroGroup[] {
  const order = config.heroGroupOrder;
  if (
    Array.isArray(order) &&
    order.length === deviceHeroGroups.length &&
    deviceHeroGroups.every((group) => order.includes(group))
  )
    return [...order];
  return config.trustpilotFirst === true
    ? ["trustpilot", "benefits", "evidence"]
    : [...deviceHeroGroups];
}
