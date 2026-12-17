import { draftText, referenceValue } from "./item-draft-values";
import {
  publicIntegrationIconKeys,
  type PublicIntegrationIconKey
} from "@taskedin/shared-types-validation";

import type { JsonObject, JsonValue } from "../../lib/types";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

export type IntegrationEditorItem = {
  iconKey: PublicIntegrationIconKey;
  id: string;
  mediaId: string;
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

function itemId(item: JsonObject, index: number) {
  return referenceValue(item.id) || `integration-${index + 1}`;
}

function iconKeyValue(...values: Array<JsonValue | undefined>): PublicIntegrationIconKey {
  const key = values.find(
    (value): value is PublicIntegrationIconKey =>
      typeof value === "string" &&
      publicIntegrationIconKeys.includes(value as PublicIntegrationIconKey)
  );
  return key ?? "plug";
}

export function createEmptyIntegrationItem(id: string): IntegrationEditorItem {
  return {
    iconKey: "plug",
    id,
    mediaId: "",
    preserved: { ar: {}, en: {} },
    title: { ar: "", en: "" }
  };
}

export function readIntegrationItems(
  value: Pick<WidgetEditorValue, "contentAr" | "contentEn">
): IntegrationEditorItem[] {
  const english = arrayValue(value.contentEn.integrations);
  const arabic = arrayValue(value.contentAr.integrations);
  const englishById = new Map(english.map((item, index) => [itemId(item, index), item]));
  const arabicById = new Map(arabic.map((item, index) => [itemId(item, index), item]));
  const ids = [...english.map(itemId), ...arabic.map(itemId).filter((id) => !englishById.has(id))];

  return ids.map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    return {
      iconKey: iconKeyValue(en.iconKey, ar.iconKey),
      id,
      mediaId: referenceValue(en.mediaId) || referenceValue(ar.mediaId),
      preserved: { ar: { ...ar }, en: { ...en } },
      title: { ar: draftText(ar.title), en: draftText(en.title) }
    };
  });
}

function serializedItem(item: IntegrationEditorItem, language: "ar" | "en"): JsonObject {
  const serialized: JsonObject = {
    ...item.preserved[language],
    iconKey: item.iconKey,
    id: item.id,
    title: item.title[language]
  };
  if (item.mediaId) serialized.mediaId = item.mediaId;
  else delete serialized.mediaId;
  return serialized;
}

export function writeIntegrationItems<Value extends WidgetEditorValue>(
  value: Value,
  items: readonly IntegrationEditorItem[]
): Value {
  return {
    ...value,
    contentAr: {
      ...value.contentAr,
      integrations: items.map((item) => serializedItem(item, "ar"))
    },
    contentEn: {
      ...value.contentEn,
      integrations: items.map((item) => serializedItem(item, "en"))
    }
  };
}

export function moveIntegrationItem(
  items: readonly IntegrationEditorItem[],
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
