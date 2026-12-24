import type {
  PublicFeatureDetailPreset,
  PublicFeatureIconKey
} from "@taskedin/shared-types-validation";

import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import type { JsonObject, JsonValue } from "../../lib/types";

export type FeatureDetailPreset = PublicFeatureDetailPreset;
export type LocalizedFeatureDetailText = { ar: string; en: string };

export type FeatureDetailEditorItem = {
  actionExternalLinkKey: string;
  actionLabel: LocalizedFeatureDetailText;
  actionLink: string;
  actionPageId: string;
  description: LocalizedFeatureDetailText;
  iconKey: PublicFeatureIconKey;
  iconColor: string;
  showBorderGlow: boolean;
  id: string;
  label: LocalizedFeatureDetailText;
  mediaId: string;
  openInNewTab: boolean;
  preserved: { ar: JsonObject; en: JsonObject };
  title: LocalizedFeatureDetailText;
};

export type FeatureDetailEditorState = {
  heroMediaId: string;
  items: FeatureDetailEditorItem[];
  relatedFeaturePageIds: string[];
  secondaryItems: FeatureDetailEditorItem[];
};

type CollectionDefinition = {
  count: number;
  key: "benefits" | "mediaItems" | "problems" | "steps" | "teamUseCases" | "trustItems";
};

const primaryCollections: Partial<Record<FeatureDetailPreset, CollectionDefinition>> = {
  featureDetailHero: { count: 3, key: "trustItems" },
  featureDetailProblem: { count: 5, key: "problems" },
  featureDetailProcess: { count: 5, key: "steps" },
  featureDetailBenefits: { count: 6, key: "benefits" },
  featureDetailMedia: { count: 3, key: "mediaItems" },
  featureDetailCta: { count: 3, key: "trustItems" }
};

const secondaryCollections: Partial<Record<FeatureDetailPreset, CollectionDefinition>> = {
  featureDetailBenefits: { count: 6, key: "teamUseCases" }
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value) ? value.map((item) => objectValue(item)) : [];
}

function stringValue(value: JsonValue | undefined): string {
  return typeof value === "string" ? value : "";
}

function booleanValue(value: JsonValue | undefined): boolean {
  return value === true;
}

function iconValue(...values: Array<JsonValue | undefined>): PublicFeatureIconKey {
  const icon = values.find((value) => typeof value === "string");
  return (typeof icon === "string" ? icon : "layers") as PublicFeatureIconKey;
}

function itemId(item: JsonObject, fallback: string): string {
  return stringValue(item.id) || fallback;
}

export function emptyFeatureDetailItem(id: string): FeatureDetailEditorItem {
  return {
    actionExternalLinkKey: "",
    actionLabel: { ar: "", en: "" },
    actionLink: "",
    actionPageId: "",
    description: { ar: "", en: "" },
    iconKey: "layers",
    iconColor: "",
    showBorderGlow: true,
    id,
    label: { ar: "", en: "" },
    mediaId: "",
    openInNewTab: false,
    preserved: { ar: {}, en: {} },
    title: { ar: "", en: "" }
  };
}

export function hasFlexibleItems(preset: FeatureDetailPreset) {
  return (
    preset === "featureDetailProblem" ||
    preset === "featureDetailProcess" ||
    preset === "featureDetailMedia" ||
    preset === "featureDetailBenefits"
  );
}

function readItems(
  value: Pick<WidgetEditorValue, "contentAr" | "contentEn">,
  preset: FeatureDetailPreset,
  definition?: CollectionDefinition
): FeatureDetailEditorItem[] {
  if (!definition) return [];
  const english = arrayValue(value.contentEn[definition.key]);
  const arabic = arrayValue(value.contentAr[definition.key]);
  const englishById = new Map(
    english.map((entry, index) => [
      itemId(entry, `${preset}-${definition.key}-${index + 1}`),
      entry
    ])
  );
  const arabicById = new Map(
    arabic.map((entry, index) => [itemId(entry, `${preset}-${definition.key}-${index + 1}`), entry])
  );
  const ids = [
    ...englishById.keys(),
    ...[...arabicById.keys()].filter((id) => !englishById.has(id))
  ];
  const count = hasFlexibleItems(preset) && ids.length ? ids.length : definition.count;
  for (let i = 1; ids.length < count; i++) {
    const id = `${preset}-${definition.key}-${i}`;
    if (!ids.includes(id)) ids.push(id);
  }

  return ids.slice(0, count).map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    return {
      ...emptyFeatureDetailItem(id),
      actionExternalLinkKey:
        stringValue(en.actionExternalLinkKey) || stringValue(ar.actionExternalLinkKey),
      actionLabel: { ar: stringValue(ar.actionLabel), en: stringValue(en.actionLabel) },
      actionLink: stringValue(en.actionLink) || stringValue(ar.actionLink),
      actionPageId: stringValue(en.actionPageId) || stringValue(ar.actionPageId),
      description: { ar: stringValue(ar.description), en: stringValue(en.description) },
      iconKey: iconValue(en.iconKey, ar.iconKey),
      showBorderGlow: (en.showBorderGlow ?? ar.showBorderGlow) !== false,
      iconColor: stringValue(en.iconColor) || stringValue(ar.iconColor),
      label: { ar: stringValue(ar.label), en: stringValue(en.label) },
      mediaId: stringValue(en.mediaId) || stringValue(ar.mediaId),
      openInNewTab: booleanValue(en.openInNewTab) || booleanValue(ar.openInNewTab),
      preserved: { ar: { ...ar }, en: { ...en } },
      title: { ar: stringValue(ar.title), en: stringValue(en.title) }
    };
  });
}

export function readFeatureDetailEditorState(
  value: WidgetEditorValue,
  preset: FeatureDetailPreset
): FeatureDetailEditorState {
  const featureDetail = objectValue(value.config.featureDetail);
  const relatedIds = Array.isArray(featureDetail.relatedFeaturePageIds)
    ? featureDetail.relatedFeaturePageIds.filter(
        (id): id is string => typeof id === "string" && id.length > 0
      )
    : [];
  return {
    heroMediaId: stringValue(featureDetail.mediaId),
    items: readItems(value, preset, primaryCollections[preset]),
    relatedFeaturePageIds: Array.from({ length: 4 }, (_, index) => relatedIds[index] ?? ""),
    secondaryItems: readItems(value, preset, secondaryCollections[preset])
  };
}

function setOptional(output: JsonObject, key: string, value: string | boolean): void {
  if (value === "" || value === false) delete output[key];
  else output[key] = value;
}

function serializedItem(
  item: FeatureDetailEditorItem,
  language: "ar" | "en",
  key: CollectionDefinition["key"]
): JsonObject {
  const output: JsonObject = { ...item.preserved[language], id: item.id };
  if (key !== "steps" && key !== "mediaItems") {
    output.iconKey = item.iconKey;
    setOptional(output, "iconColor", item.iconColor);
    if (key === "problems") {
      if (!item.showBorderGlow) output.showBorderGlow = false;
      else delete output.showBorderGlow;
    }
  }
  if (key === "trustItems") {
    output.label = item.label[language];
    return output;
  }
  output.title = item.title[language];
  output.description = item.description[language];
  if (key !== "mediaItems") return output;

  output.mediaId = item.mediaId;
  setOptional(output, "actionLabel", item.actionLabel[language]);
  setOptional(output, "actionPageId", item.actionPageId);
  setOptional(output, "actionLink", item.actionLink);
  setOptional(output, "actionExternalLinkKey", item.actionExternalLinkKey);
  setOptional(output, "openInNewTab", item.openInNewTab);
  return output;
}

export function writeFeatureDetailEditorState<Value extends WidgetEditorValue>(
  value: Value,
  preset: FeatureDetailPreset,
  state: FeatureDetailEditorState
): Value {
  const contentAr = { ...value.contentAr };
  const contentEn = { ...value.contentEn };
  for (const [definition, items] of [
    [primaryCollections[preset], state.items],
    [secondaryCollections[preset], state.secondaryItems]
  ] as const) {
    if (!definition) continue;
    contentAr[definition.key] = items.map((item) => serializedItem(item, "ar", definition.key));
    contentEn[definition.key] = items.map((item) => serializedItem(item, "en", definition.key));
  }

  const featureDetail: JsonObject = {};
  if (preset === "featureDetailHero") {
    Object.assign(featureDetail, objectValue(value.config.featureDetail));
    setOptional(featureDetail, "mediaId", state.heroMediaId);
  }
  if (preset === "featureDetailRelated") {
    featureDetail.relatedFeaturePageIds = state.relatedFeaturePageIds;
  }
  return {
    ...value,
    config: { ...value.config, featureDetail },
    contentAr,
    contentEn
  };
}

export function moveFeatureDetailItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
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
  if (moved !== undefined) next.splice(toIndex, 0, moved);
  return next;
}
