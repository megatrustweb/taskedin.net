import { featureHighlightTones } from "@taskedin/shared-types-validation/section-background";
import { draftText, referenceValue } from "./item-draft-values";
import type { JsonObject, JsonValue } from "../../lib/types";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

export { featureHighlightTones };
export type FeatureHighlightTone = (typeof featureHighlightTones)[number] | `#${string}`;

export type FeatureHighlightEditorItem = {
  actionExternalLinkKey: string;
  actionLabel: { ar: string; en: string };
  actionLink: string;
  actionPageId: string;
  boardTitle: { ar: string; en: string };
  description: { ar: string; en: string };
  featurePageId?: string;
  featureCategoryId?: string;
  featurePresentationId?: string;
  heading: { ar: string; en: string };
  id: string;
  mediaId: string;
  preserved: { ar: JsonObject; en: JsonObject };
  title: { ar: string; en: string };
  tone: FeatureHighlightTone;
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined) {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function itemId(item: JsonObject, index: number) {
  return referenceValue(item.id) || `feature-highlight-${index + 1}`;
}

function toneValue(...values: Array<JsonValue | undefined>): FeatureHighlightTone {
  const tone = values.find(
    (value): value is FeatureHighlightTone =>
      typeof value === "string" &&
      (/^#[\da-f]{6}$/i.test(value) || featureHighlightTones.some((tone) => tone === value))
  );
  return tone ?? "teal";
}

export function createEmptyFeatureHighlight(
  id: string,
  tone: FeatureHighlightTone = "teal"
): FeatureHighlightEditorItem {
  return {
    actionExternalLinkKey: "",
    actionLabel: { ar: "", en: "" },
    actionLink: "",
    actionPageId: "",
    boardTitle: { ar: "", en: "" },
    description: { ar: "", en: "" },
    heading: { ar: "", en: "" },
    id,
    mediaId: "",
    preserved: { ar: {}, en: {} },
    title: { ar: "", en: "" },
    tone
  };
}

export function readFeatureHighlights(
  value: Pick<WidgetEditorValue, "contentAr" | "contentEn">
): FeatureHighlightEditorItem[] {
  const english = arrayValue(value.contentEn.featureHighlights);
  const arabic = arrayValue(value.contentAr.featureHighlights);
  const englishById = new Map(english.map((item, index) => [itemId(item, index), item]));
  const arabicById = new Map(arabic.map((item, index) => [itemId(item, index), item]));
  const ids = [...english.map(itemId), ...arabic.map(itemId).filter((id) => !englishById.has(id))];

  return ids.map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    return {
      actionExternalLinkKey:
        referenceValue(en.actionExternalLinkKey) || referenceValue(ar.actionExternalLinkKey),
      actionLabel: { ar: draftText(ar.actionLabel), en: draftText(en.actionLabel) },
      actionLink: referenceValue(en.actionLink) || referenceValue(ar.actionLink),
      actionPageId: referenceValue(en.actionPageId) || referenceValue(ar.actionPageId),
      boardTitle: { ar: draftText(ar.boardTitle), en: draftText(en.boardTitle) },
      description: { ar: draftText(ar.description), en: draftText(en.description) },
      ...(en.featureCategoryId || ar.featureCategoryId
        ? {
            featureCategoryId:
              referenceValue(en.featureCategoryId) || referenceValue(ar.featureCategoryId)
          }
        : {}),
      ...(en.featurePageId || ar.featurePageId
        ? { featurePageId: referenceValue(en.featurePageId) || referenceValue(ar.featurePageId) }
        : {}),
      ...(en.featurePresentationId || ar.featurePresentationId
        ? {
            featurePresentationId:
              referenceValue(en.featurePresentationId) || referenceValue(ar.featurePresentationId)
          }
        : {}),
      heading: { ar: draftText(ar.heading), en: draftText(en.heading) },
      id,
      mediaId: referenceValue(en.mediaId) || referenceValue(ar.mediaId),
      preserved: { ar: { ...ar }, en: { ...en } },
      title: { ar: draftText(ar.title), en: draftText(en.title) },
      tone: toneValue(en.tone, ar.tone)
    };
  });
}

function serializedItem(item: FeatureHighlightEditorItem, language: "ar" | "en"): JsonObject {
  if (item.featureCategoryId) {
    return {
      id: item.id,
      tone: item.tone,
      featureCategoryId: item.featureCategoryId,
      ...(item.mediaId ? { mediaId: item.mediaId } : {})
    };
  }
  if (item.featurePageId) {
    return {
      id: item.id,
      featurePageId: item.featurePageId,
      tone: item.tone,
      ...(item.featurePresentationId ? { featurePresentationId: item.featurePresentationId } : {})
    };
  }
  const serialized: JsonObject = {
    ...item.preserved[language],
    id: item.id,
    actionLabel: item.actionLabel[language],
    title: item.title[language],
    heading: item.heading[language],
    description: item.description[language],
    boardTitle: item.boardTitle[language],
    tone: item.tone
  };
  if (item.actionExternalLinkKey) serialized.actionExternalLinkKey = item.actionExternalLinkKey;
  else delete serialized.actionExternalLinkKey;
  if (item.actionLink) serialized.actionLink = item.actionLink;
  else delete serialized.actionLink;
  if (item.actionPageId) serialized.actionPageId = item.actionPageId;
  else delete serialized.actionPageId;
  if (item.mediaId) serialized.mediaId = item.mediaId;
  else delete serialized.mediaId;
  return serialized;
}

export function writeFeatureHighlights<Value extends WidgetEditorValue>(
  value: Value,
  items: readonly FeatureHighlightEditorItem[]
): Value {
  return {
    ...value,
    contentAr: {
      ...value.contentAr,
      featureHighlights: items.map((item) => serializedItem(item, "ar"))
    },
    contentEn: {
      ...value.contentEn,
      featureHighlights: items.map((item) => serializedItem(item, "en"))
    }
  };
}

export function moveFeatureHighlight(
  items: readonly FeatureHighlightEditorItem[],
  fromIndex: number,
  toIndex: number
) {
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
