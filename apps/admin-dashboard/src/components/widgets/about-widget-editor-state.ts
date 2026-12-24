import type { JsonObject, JsonValue } from "../../lib/types";

export type AboutEditorValue = {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
};

export type AboutLocalizedValue = { ar: string; en: string };

export type AboutCollectionItem = {
  id: string;
  localized: Record<string, AboutLocalizedValue>;
  shared: JsonObject;
};

export type AboutCollectionSchema = {
  key: string;
  stringField?: string;
  localizedFields: readonly string[];
  sharedFields?: readonly string[];
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined, stringField?: string) {
  return Array.isArray(value)
    ? value.map((entry) =>
        stringField && typeof entry === "string" ? { [stringField]: entry } : objectValue(entry)
      )
    : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

function itemId(item: JsonObject, index: number, key: string) {
  return stringValue(item.id).trim() || `${key}-item-${index + 1}`;
}

function sharedValue(english: JsonObject, arabic: JsonObject, field: string) {
  const englishValue = english[field];
  if (englishValue !== undefined && englishValue !== null && englishValue !== "") {
    return englishValue;
  }
  return arabic[field] ?? "";
}

export function createEmptyAboutCollectionItem(
  id: string,
  schema: AboutCollectionSchema
): AboutCollectionItem {
  return {
    id,
    localized: Object.fromEntries(
      schema.localizedFields.map((field) => [field, { ar: "", en: "" }])
    ),
    shared: Object.fromEntries((schema.sharedFields ?? []).map((field) => [field, ""]))
  };
}

export function readAboutCollection(
  value: Pick<AboutEditorValue, "contentAr" | "contentEn">,
  schema: AboutCollectionSchema
): AboutCollectionItem[] {
  const english = arrayValue(value.contentEn[schema.key], schema.stringField);
  const arabic = arrayValue(value.contentAr[schema.key], schema.stringField);
  const englishById = new Map(
    english.map((item, index) => [itemId(item, index, schema.key), item] as const)
  );
  const arabicById = new Map(
    arabic.map((item, index) => [itemId(item, index, schema.key), item] as const)
  );
  const ids = [
    ...english.map((item, index) => itemId(item, index, schema.key)),
    ...arabic
      .map((item, index) => itemId(item, index, schema.key))
      .filter((id) => !englishById.has(id))
  ];

  return ids.map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    return {
      id,
      localized: Object.fromEntries(
        schema.localizedFields.map((field) => [
          field,
          { ar: stringValue(ar[field]), en: stringValue(en[field]) }
        ])
      ),
      shared: Object.fromEntries(
        (schema.sharedFields ?? []).map((field) => [field, sharedValue(en, ar, field)])
      )
    };
  });
}

function serializedItems(
  items: readonly AboutCollectionItem[],
  source: JsonValue | undefined,
  language: "ar" | "en",
  schema: AboutCollectionSchema
): JsonValue[] {
  const originals = new Map(
    arrayValue(source).map((entry, index) => [itemId(entry, index, schema.key), entry] as const)
  );
  return items.map((item) => {
    // Keep metadata such as tone, and keep the original shape of text-only badges.
    const previous = originals.get(item.id);
    if (
      schema.stringField &&
      !schema.sharedFields?.length &&
      (!previous || !Object.keys(previous).length)
    ) {
      return item.localized[schema.stringField]?.[language] ?? "";
    }
    const next: JsonObject = { ...previous, id: item.id };
    for (const key of schema.localizedFields) {
      const text = item.localized[key]?.[language] ?? "";
      if (text || !previous || Object.hasOwn(previous, key)) next[key] = text;
    }
    for (const key of schema.sharedFields ?? []) {
      const value = item.shared[key];
      if (value === undefined || value === null || value === "") delete next[key];
      else next[key] = value;
    }
    return next;
  });
}

export function writeAboutCollection<Value extends AboutEditorValue>(
  value: Value,
  schema: AboutCollectionSchema,
  items: readonly AboutCollectionItem[]
): Value {
  return {
    ...value,
    contentAr: {
      ...value.contentAr,
      [schema.key]: serializedItems(items, value.contentAr[schema.key], "ar", schema)
    },
    contentEn: {
      ...value.contentEn,
      [schema.key]: serializedItems(items, value.contentEn[schema.key], "en", schema)
    }
  };
}

export function moveAboutCollectionItem(
  items: readonly AboutCollectionItem[],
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
