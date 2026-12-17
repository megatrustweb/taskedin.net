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
