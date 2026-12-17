import { resolvePublicWidgetConfig } from "@taskedin/shared-types-validation";
import { readSectionBackground } from "@taskedin/shared-types-validation/section-background";

import {
  isAboutCapablePublicWidgetPresentation,
  isBlogsCapablePublicWidgetPresentation,
  isContactCapablePublicWidgetPresentation,
  isFeaturesCapablePublicWidgetPresentation,
  isFeatureDetailCapablePublicWidgetPresentation,
  isFaqsCapablePublicWidgetPresentation,
  isHomeCapablePublicWidgetPresentation,
  isOnboardingCapablePublicWidgetPresentation,
  isPolicyCapablePublicWidgetPresentation,
  isPricingCapablePublicWidgetPresentation,
  type PublicWidgetViewModel,
  type ResolvedPublicWidgetPresentation
} from "../components/widgets/widget-types";
import { asObject } from "./i18n";
import type { JsonObject, PublicPageWidget, SupportedLanguage } from "./types";
import { isPublicWidgetKey } from "./widget-registry";

function reportUnknownPublicWidgetDefinition(widgetId: string, key: string) {
  console.warn("[public-widget] omitted unknown widget definition", { key, widgetId });
}

function resolvedPresentation(
  presentation: ReturnType<typeof resolvePublicWidgetConfig>["data"]["presentation"]
): ResolvedPublicWidgetPresentation {
  if (presentation && isFeatureDetailCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "feature-detail", value: presentation };
  }
  if (presentation && isPolicyCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "policy", value: presentation };
  }
  if (presentation && isContactCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "contact", value: presentation };
  }
  if (presentation && isFaqsCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "faqs", value: presentation };
  }
  if (presentation && isOnboardingCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "onboarding", value: presentation };
  }
  if (presentation && isBlogsCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "blogs", value: presentation };
  }
  if (presentation && isAboutCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "about", value: presentation };
  }
  if (presentation && isFeaturesCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "features", value: presentation };
  }
  if (presentation && isPricingCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "pricing", value: presentation };
  }
  if (presentation && isHomeCapablePublicWidgetPresentation(presentation)) {
    return { dispatch: "home", value: presentation };
  }
  return { dispatch: "legacy", value: presentation ?? null };
}

export function buildPublicWidgetViewModel(
  widget: PublicPageWidget,
  language: SupportedLanguage,
  options: Readonly<{ reportUnknown?: boolean }> = {}
): PublicWidgetViewModel | null {
  const key = widget.widgetDefinition?.key;
  if (!key) return null;
  if (!isPublicWidgetKey(key)) {
    if (options.reportUnknown !== false) reportUnknownPublicWidgetDefinition(widget.id, key);
    return null;
  }

  const content = asObject(language === "ar" ? widget.contentAr : widget.contentEn);
  const fallbackContent = asObject(language === "ar" ? widget.contentEn : widget.contentAr);
  const resolution = resolvePublicWidgetConfig(key, widget.config);
  const config = resolution.data as JsonObject;
  const sectionBackground = readSectionBackground(config.sectionBackground);

  return {
    ...(sectionBackground && { sectionBackground }),
    config,
    content,
    fallbackContent,
    id: widget.id,
    key,
    presentation: resolvedPresentation(resolution.data.presentation)
  };
}
