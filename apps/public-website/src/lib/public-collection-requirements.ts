import type {
  PublicWidgetViewModel,
  ResolvedPublicWidgetPresentation
} from "../components/widgets/widget-types";
import { buildPublicWidgetViewModel } from "./widget-view-model";
import { isIsolatedPublicWidgetKey, type PublicWidgetKey } from "./widget-registry";
import type { PublicPage, SupportedLanguage } from "./types";

export const publicCollectionKeys = [
  "features",
  "blog",
  "faqs",
  "onboarding",
  "pricing",
  "requestTypes"
] as const;

export type PublicCollectionKey = (typeof publicCollectionKeys)[number];

function assertNever(value: never): never {
  throw new Error(`Unhandled public collection requirement: ${String(value)}`);
}

export function requirementForWidgetKey(key: PublicWidgetKey): PublicCollectionKey | null {
  switch (key) {
    case "feature_detail_hero":
    case "feature_listing":
      return "features";
    case "blog_listing":
      return "blog";
    case "faq_accordion":
      return "faqs";
    case "onboarding_videos":
      return "onboarding";
    case "comparison_table":
    case "pricing_plans":
    case "pricing_teaser":
      return "pricing";
    case "service_request_form":
      return "requestTypes";
    case "app_store_links":
    case "benefits":
    case "blog_post_content":
    case "feature_guide":
    case "cards_grid":
    case "company_profile_download":
    case "contact_info":
    case "cta_banner":
    case "hero":
    case "how_it_works":
    case "inner_hero":
    case "logo_grid":
    case "media_gallery":
    case "our_platforms":
    case "policy_rich_text":
    case "problem_solved":
    case "rich_text":
    case "status_message":
      return null;
    default:
      return assertNever(key);
  }
}

function requirementForWidget(widget: PublicWidgetViewModel): PublicCollectionKey | null {
  if (
    widget.key === "cards_grid" &&
    ((widget.presentation.dispatch === "home" &&
      ["featuresWheelV2", "showcaseSlider"].includes(widget.presentation.value.preset)) ||
      (widget.presentation.dispatch === "about" &&
        widget.presentation.value.preset === "aboutCapabilities"))
  ) {
    const cards = widget.content.cards_grid ?? widget.fallbackContent.cards_grid;
    if (
      Array.isArray(cards) &&
      cards.some(
        (card) =>
          card &&
          typeof card === "object" &&
          (("featurePageId" in card && typeof card.featurePageId === "string") ||
            ("featureCategoryId" in card && typeof card.featureCategoryId === "string"))
      )
    )
      return "features";
  }

  const dispatch: ResolvedPublicWidgetPresentation["dispatch"] = widget.presentation.dispatch;
  switch (dispatch) {
    case "about":
    case "blogs":
    case "contact":
    case "faqs":
    case "feature-detail":
    case "features":
    case "home":
    case "legacy":
    case "onboarding":
    case "policy":
    case "pricing":
      return requirementForWidgetKey(widget.key);
    default:
      return assertNever(dispatch);
  }
}

export function resolvePublicCollectionRequirements(
  page: PublicPage,
  language: SupportedLanguage
): ReadonlySet<PublicCollectionKey> {
  const requirements = new Set<PublicCollectionKey>();
  if (page.purpose === "BLOG_POST") requirements.add("blog");

  for (const widget of page.widgets ?? []) {
    if (widget.status && widget.status !== "ACTIVE") continue;
    if (isIsolatedPublicWidgetKey(widget.widgetDefinition?.key)) continue;
    const viewModel = buildPublicWidgetViewModel(widget, language);
    if (!viewModel) continue;
    const requirement = requirementForWidget(viewModel);
    if (requirement) requirements.add(requirement);
  }
  return requirements;
}
