export const publicWidgetKeys = [
  "hero",
  "inner_hero",
  "rich_text",
  "cards_grid",
  "logo_grid",
  "feature_listing",
  "feature_detail_hero",
  "problem_solved",
  "how_it_works",
  "benefits",
  "media_gallery",
  "pricing_teaser",
  "pricing_plans",
  "comparison_table",
  "faq_accordion",
  "blog_listing",
  "blog_post_content",
  "feature_guide",
  "cta_banner",
  "contact_info",
  "service_request_form",
  "app_store_links",
  "company_profile_download",
  "our_platforms",
  "onboarding_videos",
  "policy_rich_text",
  "status_message"
] as const;

export const isolatedPublicWidgetKeys = ["custom_code"] as const;
export type IsolatedPublicWidgetKey = (typeof isolatedPublicWidgetKeys)[number];

export function isIsolatedPublicWidgetKey(key?: string | null): key is IsolatedPublicWidgetKey {
  return Boolean(key && isolatedPublicWidgetKeys.includes(key as IsolatedPublicWidgetKey));
}

export type PublicWidgetKey = (typeof publicWidgetKeys)[number];

export function isPublicWidgetKey(key?: string | null): key is PublicWidgetKey {
  return Boolean(key && publicWidgetKeys.includes(key as PublicWidgetKey));
}
