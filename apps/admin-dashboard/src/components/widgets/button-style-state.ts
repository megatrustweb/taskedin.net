import {
  cardButtonSlot,
  isBlockButtonStyle,
  isBlockButtonStyles,
  type BlockButtonSlot
} from "@taskedin/shared-types-validation";
import {
  getWidgetEditorFields,
  isBlogPostHero
} from "../../features/page-builder/section-editors/registry-core";
import type {
  SectionEditorSubject,
  SectionEditorValue
} from "../../features/page-builder/section-editors/types";
import type { JsonObject, JsonValue } from "../../lib/types";
import { aboutWidgetEditorConfigs, isAboutWidgetPreset } from "./about-widget-editor-config";

function object(value: JsonValue | undefined): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function array(content: JsonObject, keys: string[]): JsonValue[] {
  for (const key of keys) {
    const items = content[key];
    if (Array.isArray(items) && items.length) return items;
  }
  return [];
}

function cardSources(key: string, preset: string): string[] {
  if (preset === "featureDetailMedia") return ["mediaItems"];
  if (preset === "solutionTabs") return ["solutions", "tabs", "cards_grid", "items"];
  if (preset === "mediaSplit") return ["benefits", "items"];
  if (key === "feature_listing") return ["featureHighlights"];
  if (
    key === "cards_grid" &&
    ![
      "showcaseSlider",
      "testimonialCarousel",
      "aboutCapabilities",
      "onboardingLearningPath"
    ].includes(preset)
  ) {
    return ["cards_grid", "cards", "items"];
  }
  return [];
}

export function buttonSlots(
  widget: SectionEditorSubject,
  value: SectionEditorValue,
  locale: "ar" | "en"
) {
  const key = widget.rendererKey;
  const preset = String(object(value.config.presentation).preset ?? "default");
  const slots = new Set<Exclude<BlockButtonSlot, `card:${string}`>>();
  const cards = new Map<BlockButtonSlot, string>();
  if (isBlogPostHero(widget) || key === "custom_code") return { slots, cards };

  if (isAboutWidgetPreset(preset)) {
    for (const slot of aboutWidgetEditorConfigs[preset].actions ?? []) slots.add(slot);
  } else if (preset === "policyCta") {
    slots.add("primary");
  } else if (preset !== "policyHero") {
    const fields = getWidgetEditorFields(key, preset);
    if (
      fields.some((field) =>
        ["primaryCta", "buttonLabel", "submitLabel", "supportLabel"].includes(field.key)
      )
    )
      slots.add("primary");
    if (fields.some((field) => field.key === "secondaryCta")) slots.add("secondary");
  }
  if (preset === "blogsIndex" && value.config.searchEnabled !== false) slots.add("primary");
  if (["pricing_teaser", "pricing_plans"].includes(key)) {
    slots.add("quote");
    slots.add("trial");
  }
  if (preset === "contactDetails") {
    for (const channel of ["email", "phone", "whatsapp"] as const) {
      if (value.config[channel]) slots.add(channel);
    }
  }
  if (preset === "onboardingLibrary") slots.add("featured");
  if (
    key === "blog_listing" ||
    preset === "onboardingLibrary" ||
    preset === "faqsDirectory" ||
    preset === "featuresIndexGrid" ||
    preset === "featureDetailRelated"
  ) {
    slots.add("cards");
  }
  if (preset === "featuresWheelV2" && value.config.showTerminalCard !== false)
    slots.add("terminal");

  const sources = cardSources(key, preset);
  const localized =
    locale === "ar" ? [value.contentAr, value.contentEn] : [value.contentEn, value.contentAr];
  for (const content of localized) {
    array(content, sources).forEach((entry, index) => {
      if (preset === "capabilityColumns" && index >= 6) return;
      const item = object(entry);
      if (
        !item.featurePageId &&
        !item.featureCategoryId &&
        !item.ctaLabel &&
        !item.buttonLabel &&
        !item.actionLabel
      )
        return;
      const slot = cardButtonSlot(item, index);
      if (cards.has(slot)) return;
      const title = [item.title, item.heading, item.label, item.ctaLabel, item.actionLabel].find(
        (text) => typeof text === "string" && text.trim()
      );
      cards.set(slot, typeof title === "string" ? title.replace(/<\/?highlight>/gu, "") : "");
    });
  }
  if (preset === "featureDetailRelated") {
    array(object(value.config.featureDetail), ["relatedFeaturePageIds"]).forEach(
      (featurePageId, index) => {
        if (featurePageId) cards.set(cardButtonSlot({ featurePageId }, index), "");
      }
    );
  }
  if (cards.size) slots.add("cards");
  return { slots, cards };
}

export function withButtonSetting(value: SectionEditorValue, slot: BlockButtonSlot, style: string) {
  const config = { ...value.config };
  const buttons = isBlockButtonStyles(config.buttonStyles) ? { ...config.buttonStyles } : {};
  if (isBlockButtonStyle(style)) buttons[slot] = style;
  else delete buttons[slot];
  if (Object.keys(buttons).length) config.buttonStyles = buttons;
  else delete config.buttonStyles;
  return { ...value, config };
}
