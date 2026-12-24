import { publicSolutionTabTones } from "@taskedin/shared-types-validation/section-background";
import type { JsonObject, JsonValue } from "../../lib/types";

export const solutionTabTones = publicSolutionTabTones;
export type SolutionTabTone = (typeof solutionTabTones)[number] | `#${string}`;

type LocalizedText = { ar: string; en: string };

export type SolutionTabEditorSlide = {
  id: string;
  label: LocalizedText;
  mediaId: string;
};

export type SolutionTabEditorItem = {
  ctaLabel: LocalizedText;
  ctaPageId: string;
  description: LocalizedText;
  externalLinkKey: string;
  eyebrow: LocalizedText;
  id: string;
  link: string;
  openInNewTab: boolean;
  slides: SolutionTabEditorSlide[];
  tabLabel: LocalizedText;
  tags: { ar: string[]; en: string[] };
  title: LocalizedText;
  tone: SolutionTabTone;
  fallback?: { ar: JsonObject; en: JsonObject };
};

type SolutionTabsEditorValue = {
  contentAr: JsonObject;
  contentEn: JsonObject;
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined) {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

function stringArray(value: JsonValue | undefined) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
    : [];
}

function booleanValue(value: JsonValue | undefined) {
  return value === true;
}

function toneValue(value: JsonValue | undefined): SolutionTabTone {
  if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) return value as SolutionTabTone;
  return solutionTabTones.find((tone) => tone === value) ?? "teal";
}

function recordId(record: JsonObject, index: number, prefix: string) {
  return stringValue(record.id).trim() || `${prefix}-${index + 1}`;
}

function pairedRecords(en: JsonObject[], ar: JsonObject[], prefix: string) {
  const englishById = new Map(en.map((record, index) => [recordId(record, index, prefix), record]));
  const arabicById = new Map(ar.map((record, index) => [recordId(record, index, prefix), record]));
  const ids = [
    ...en.map((record, index) => recordId(record, index, prefix)),
    ...ar
      .map((record, index) => recordId(record, index, prefix))
      .filter((id) => !englishById.has(id))
  ];
  return ids.map((id) => ({
    ar: arabicById.get(id) ?? {},
    en: englishById.get(id) ?? {},
    id
  }));
}

function readSlides(en: JsonObject, ar: JsonObject, tabId: string): SolutionTabEditorSlide[] {
  return pairedRecords(arrayValue(en.slides), arrayValue(ar.slides), `${tabId}-slide`).map(
    ({ ar: arSlide, en: enSlide, id }) => {
      const shared = Object.keys(enSlide).length > 0 ? enSlide : arSlide;
      return {
        id,
        label: { ar: stringValue(arSlide.label), en: stringValue(enSlide.label) },
        mediaId: stringValue(shared.mediaId) || stringValue(arSlide.mediaId)
      };
    }
  );
}

export function createEmptySolutionTab(id: string): SolutionTabEditorItem {
  return {
    ctaLabel: { ar: "", en: "" },
    ctaPageId: "",
    description: { ar: "", en: "" },
    externalLinkKey: "",
    eyebrow: { ar: "", en: "" },
    id,
    link: "",
    openInNewTab: false,
    slides: [],
    tabLabel: { ar: "", en: "" },
    tags: { ar: [], en: [] },
    title: { ar: "", en: "" },
    tone: "teal"
  };
}

export function createEmptySolutionSlide(id: string): SolutionTabEditorSlide {
  return { id, label: { ar: "", en: "" }, mediaId: "" };
}

// The public slider falls back to stored artwork or a localised dashboard model
// if no slide is renderable. Retain them with their original tab when reordering.
function fallbackVisual(record: JsonObject): JsonObject {
  const fields: JsonObject = {};
  for (const key of ["visual", "mediaId", "imageMediaId"]) {
    const field = record[key];
    if (field !== undefined) fields[key] = field;
  }
  return fields;
}

export function readSolutionTabs(value: SolutionTabsEditorValue): SolutionTabEditorItem[] {
  const en = arrayValue(value.contentEn.solutions ?? value.contentEn.tabs);
  const ar = arrayValue(value.contentAr.solutions ?? value.contentAr.tabs);
  return pairedRecords(en, ar, "solution-tab").map(({ ar: arTab, en: enTab, id }) => {
    const shared = Object.keys(enTab).length > 0 ? enTab : arTab;
    return {
      fallback: { ar: fallbackVisual(arTab), en: fallbackVisual(enTab) },
      ctaLabel: { ar: stringValue(arTab.ctaLabel), en: stringValue(enTab.ctaLabel) },
      ctaPageId: stringValue(shared.ctaPageId) || stringValue(arTab.ctaPageId),
      description: { ar: stringValue(arTab.description), en: stringValue(enTab.description) },
      externalLinkKey: stringValue(shared.externalLinkKey) || stringValue(arTab.externalLinkKey),
      eyebrow: { ar: stringValue(arTab.eyebrow), en: stringValue(enTab.eyebrow) },
      id,
      link: stringValue(shared.link) || stringValue(arTab.link),
      openInNewTab: booleanValue(shared.openInNewTab) || booleanValue(arTab.openInNewTab),
      slides: readSlides(enTab, arTab, id),
      tabLabel: { ar: stringValue(arTab.tabLabel), en: stringValue(enTab.tabLabel) },
      tags: { ar: stringArray(arTab.tags), en: stringArray(enTab.tags) },
      title: { ar: stringValue(arTab.title), en: stringValue(enTab.title) },
      tone: toneValue(shared.tone ?? arTab.tone)
    };
  });
}

function serializedSlide(slide: SolutionTabEditorSlide, language: "ar" | "en"): JsonObject {
  return {
    id: slide.id,
    label: slide.label[language],
    ...(slide.mediaId ? { mediaId: slide.mediaId } : {})
  };
}

function serializedTab(tab: SolutionTabEditorItem, language: "ar" | "en"): JsonObject {
  return {
    ...tab.fallback?.[language],
    id: tab.id,
    tone: tab.tone,
    tabLabel: tab.tabLabel[language],
    eyebrow: tab.eyebrow[language],
    title: tab.title[language],
    description: tab.description[language],
    tags: tab.tags[language],
    slides: tab.slides.map((slide) => serializedSlide(slide, language)),
    ...(tab.ctaLabel[language] ? { ctaLabel: tab.ctaLabel[language] } : {}),
    ...(tab.ctaPageId ? { ctaPageId: tab.ctaPageId } : {}),
    ...(tab.externalLinkKey ? { externalLinkKey: tab.externalLinkKey } : {}),
    ...(tab.link ? { link: tab.link } : {}),
    ...(tab.openInNewTab ? { openInNewTab: true } : {})
  };
}

export function writeSolutionTabs<Value extends SolutionTabsEditorValue>(
  value: Value,
  tabs: readonly SolutionTabEditorItem[]
): Value {
  return {
    ...value,
    contentAr: { ...value.contentAr, solutions: tabs.map((tab) => serializedTab(tab, "ar")) },
    contentEn: { ...value.contentEn, solutions: tabs.map((tab) => serializedTab(tab, "en")) }
  };
}

export function moveSolutionItem<Item>(items: readonly Item[], fromIndex: number, toIndex: number) {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
}
