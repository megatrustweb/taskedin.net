import { draftText, referenceValue } from "./item-draft-values";
import { isBlockIconKey, type BlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import type { JsonObject, JsonValue } from "../../lib/types";
import type { CtaFieldBindings } from "../cta/destination-picker-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

export type BenefitEditorItem = {
  ctaLabel: { ar: string; en: string };
  ctaPageId: string;
  description: { ar: string; en: string };
  destinationEdited?: boolean;
  externalLinkKey: string;
  id: string;
  iconKey?: BlockIconKey;
  iconMediaId?: string;
  link: string;
  preserved: { ar: JsonObject; en: JsonObject };
  title: { ar: string; en: string };
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined) {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function explicitItemId(item: JsonObject) {
  return referenceValue(item.id);
}

export function createEmptyBenefitItem(id: string): BenefitEditorItem {
  return {
    ctaLabel: { ar: "", en: "" },
    ctaPageId: "",
    description: { ar: "", en: "" },
    externalLinkKey: "",
    id,
    link: "",
    preserved: { ar: {}, en: {} },
    title: { ar: "", en: "" }
  };
}

export function readBenefitItems(
  value: Pick<WidgetEditorValue, "contentAr" | "contentEn">
): BenefitEditorItem[] {
  const english = arrayValue(value.contentEn.benefits);
  const arabic = arrayValue(value.contentAr.benefits);
  const usedArabicIndexes = new Set<number>();
  const paired = english.map((en, index) => {
    const englishId = explicitItemId(en);
    let arabicIndex = englishId
      ? arabic.findIndex(
          (item, candidateIndex) =>
            !usedArabicIndexes.has(candidateIndex) && explicitItemId(item) === englishId
        )
      : -1;
    const positionalArabic = arabic[index];
    if (
      arabicIndex < 0 &&
      positionalArabic &&
      !usedArabicIndexes.has(index) &&
      (!englishId || !explicitItemId(positionalArabic))
    ) {
      arabicIndex = index;
    }
    if (arabicIndex >= 0) usedArabicIndexes.add(arabicIndex);
    const ar = arabicIndex >= 0 ? (arabic[arabicIndex] ?? {}) : {};
    const id = englishId || explicitItemId(ar) || `benefit-item-${index + 1}`;
    return {
      ctaLabel: { ar: draftText(ar.ctaLabel), en: draftText(en.ctaLabel) },
      ctaPageId: referenceValue(en.ctaPageId) || referenceValue(ar.ctaPageId),
      description: { ar: draftText(ar.description), en: draftText(en.description) },
      externalLinkKey: referenceValue(en.externalLinkKey) || referenceValue(ar.externalLinkKey),
      id,
      iconKey: [en.iconKey, ar.iconKey].find(isBlockIconKey),
      iconMediaId: referenceValue(en.iconMediaId) || referenceValue(ar.iconMediaId),
      link:
        referenceValue(en.link) ||
        referenceValue(ar.link) ||
        referenceValue(en.url) ||
        referenceValue(ar.url),
      preserved: { ar: { ...ar }, en: { ...en } },
      title: { ar: draftText(ar.title), en: draftText(en.title) }
    };
  });

  const unpairedArabic = arabic.flatMap((ar, index) => {
    if (usedArabicIndexes.has(index)) return [];
    const id = explicitItemId(ar) || `benefit-item-${english.length + index + 1}`;
    return [
      {
        ctaLabel: { ar: draftText(ar.ctaLabel), en: "" },
        ctaPageId: referenceValue(ar.ctaPageId),
        description: { ar: draftText(ar.description), en: "" },
        externalLinkKey: referenceValue(ar.externalLinkKey),
        id,
        iconKey: isBlockIconKey(ar.iconKey) ? ar.iconKey : undefined,
        iconMediaId: referenceValue(ar.iconMediaId),
        link: referenceValue(ar.link) || referenceValue(ar.url),
        preserved: { ar: { ...ar }, en: {} },
        title: { ar: draftText(ar.title), en: "" }
      }
    ];
  });

  return [...paired, ...unpairedArabic];
}

function serializedItem(item: BenefitEditorItem, language: "ar" | "en"): JsonObject {
  const serialized: JsonObject = {
    ...item.preserved[language],
    description: item.description[language],
    id: item.id,
    title: item.title[language]
  };
  if (item.iconKey) serialized.iconKey = item.iconKey;
  else delete serialized.iconKey;
  if (item.iconMediaId) serialized.iconMediaId = item.iconMediaId;
  else delete serialized.iconMediaId;
  delete serialized.ctaLabel;
  if (item.ctaLabel[language]) serialized.ctaLabel = item.ctaLabel[language];

  if (item.destinationEdited) {
    for (const key of ["ctaPageId", "link", "url", "externalLinkKey"]) {
      delete serialized[key];
    }
    if (item.ctaPageId) serialized.ctaPageId = item.ctaPageId;
    if (item.link) serialized.link = item.link;
    if (item.externalLinkKey) serialized.externalLinkKey = item.externalLinkKey;
  }
  return serialized;
}

export function writeBenefitItems<Value extends WidgetEditorValue>(
  value: Value,
  items: readonly BenefitEditorItem[]
): Value {
  return {
    ...value,
    contentAr: { ...value.contentAr, benefits: items.map((item) => serializedItem(item, "ar")) },
    contentEn: { ...value.contentEn, benefits: items.map((item) => serializedItem(item, "en")) }
  };
}

export function moveBenefitItem(
  items: readonly BenefitEditorItem[],
  fromIndex: number,
  toIndex: number
) {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  )
    return [...items];
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
}

export function updateBenefitItemDestination<Value extends WidgetEditorValue>(
  value: Value,
  id: string,
  destination: CtaFieldBindings
): Value {
  return writeBenefitItems(
    value,
    readBenefitItems(value).map((item) =>
      item.id === id
        ? {
            ...item,
            ctaPageId: destination.pageId,
            destinationEdited: true,
            externalLinkKey: destination.externalLinkKey,
            link: destination.link
          }
        : item
    )
  );
}
