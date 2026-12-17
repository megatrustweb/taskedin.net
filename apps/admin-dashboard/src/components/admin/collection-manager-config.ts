import { adminDomainLabelKeys, formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { AdminTranslator } from "../../i18n/translator";
import type { MediaCategory } from "../../lib/media-picker";
import type { JsonObject, JsonValue } from "../../lib/types";
import type { LocalizedFieldKind } from "../localized-field";

export type AdminFieldKind =
  | "text"
  | "textarea"
  | "richText"
  | "number"
  | "boolean"
  | "status"
  | "media"
  | "relation"
  | "json";

export interface AdminRelationField {
  endpoint: string;
  valueKey?: string;
  labelArKey: string;
  labelEnKey: string;
}

export interface AdminField {
  key: string;
  label: string;
  labelKey?: AdminMessageKey;
  groupLabelKey?: AdminMessageKey;
  kind?: AdminFieldKind;
  required?: boolean;
  clearable?: boolean;
  defaultValue?: string;
  immutableOnEdit?: boolean;
  allowedMediaCategories?: readonly MediaCategory[];
  relation?: AdminRelationField;
}

export interface CollectionReadinessRule {
  keys: string[];
  label: string;
  labelKey?: AdminMessageKey;
  mode?: "all" | "any";
}

export interface CollectionConfig {
  title: string;
  titleKey?: AdminMessageKey;
  description: string;
  descriptionKey?: AdminMessageKey;
  endpoint: string;
  listFields: AdminField[];
  formFields: AdminField[];
  permissionNote?: string;
  permissionNoteKey?: AdminMessageKey;
  emptyTitle?: string;
  emptyTitleKey?: AdminMessageKey;
  readinessRules?: CollectionReadinessRule[];
}

export type AdminItem = JsonObject & {
  id: string;
  status?: string;
  updatedAt?: string;
  createdAt?: string;
};

export type CollectionFormField =
  | { kind: "single"; field: AdminField }
  | { kind: "localized"; ar: AdminField; en: AdminField; key: string; label: string };

function localizedFieldPart(field: AdminField) {
  const match = field.key.match(/^(.*)(Ar|En)$/);
  if (!match?.[1] || !match[2]) return null;
  return { base: match[1], language: match[2] === "Ar" ? ("ar" as const) : ("en" as const) };
}

function fallbackLocalizedLabel(field: AdminField) {
  return field.label.replace(/\s+(AR|EN)$/i, "");
}

export function collectionFieldLabel(field: AdminField, translator?: Pick<AdminTranslator, "t">) {
  return field.labelKey && translator ? translator.t(field.labelKey) : field.label;
}

export function groupCollectionFormFields(
  fields: AdminField[],
  translator?: Pick<AdminTranslator, "t">
): CollectionFormField[] {
  const consumed = new Set<string>();
  const byKey = new Map(fields.map((field) => [field.key, field]));

  return fields.flatMap<CollectionFormField>((field): CollectionFormField[] => {
    if (consumed.has(field.key)) return [];
    const part = localizedFieldPart(field);
    if (!part) return [{ kind: "single", field }];

    const ar = byKey.get(`${part.base}Ar`);
    const en = byKey.get(`${part.base}En`);
    if (!ar || !en) return [{ kind: "single", field }];

    consumed.add(ar.key);
    consumed.add(en.key);
    return [
      {
        kind: "localized",
        ar,
        en,
        key: part.base,
        label:
          (en.groupLabelKey && translator ? translator.t(en.groupLabelKey) : "") ||
          fallbackLocalizedLabel(en) ||
          fallbackLocalizedLabel(ar) ||
          part.base
      }
    ];
  });
}

export function collectionConfigCopy(
  config: CollectionConfig,
  translator: Pick<AdminTranslator, "t">
) {
  return {
    title: config.titleKey ? translator.t(config.titleKey) : config.title,
    description: config.descriptionKey ? translator.t(config.descriptionKey) : config.description,
    emptyTitle: config.emptyTitleKey
      ? translator.t(config.emptyTitleKey)
      : (config.emptyTitle ?? translator.t("content.collection.empty")),
    permissionNote: config.permissionNoteKey
      ? translator.t(config.permissionNoteKey)
      : config.permissionNote
  };
}

export function collectionFieldDirection(
  field: Pick<AdminField, "key" | "kind"> & Partial<Pick<AdminField, "label">>
) {
  return field.kind === "json" ||
    /(?:slug|Url)(?:Ar|En)?$|^(?:id|key)$|(?:Id|Key)$|(?:published|scheduled|created|updated)At$/.test(
      field.key
    )
    ? ("ltr" as const)
    : ("content" as const);
}

export function collectionFormValidationKey(
  fields: readonly AdminField[],
  form: Readonly<Record<string, string>>
): AdminMessageKey | null {
  if (fields.some((field) => field.required && !form[field.key]?.trim())) {
    return "content.validation.required";
  }
  if (
    fields.some(
      (field) =>
        field.kind === "number" &&
        Boolean(form[field.key]?.trim()) &&
        !Number.isFinite(Number(form[field.key]))
    )
  ) {
    return "content.validation.invalidNumber";
  }
  for (const field of fields) {
    if (field.kind !== "json" || !form[field.key]?.trim()) continue;
    try {
      JSON.parse(form[field.key]);
    } catch {
      return "content.validation.invalidJson";
    }
  }
  return null;
}

export function localizedCollectionValue(
  value: JsonValue | undefined,
  field: Pick<AdminField, "key" | "kind"> & Partial<Pick<AdminField, "label">>,
  translator: Pick<AdminTranslator, "t">
) {
  if (value === undefined || value === null || value === "") {
    return translator.t("content.values.notProvided");
  }
  if (typeof value === "boolean") {
    return translator.t(value ? "content.values.yes" : "content.values.no");
  }
  const domainValue = `status.${String(value).toUpperCase()}`;
  if ((field.kind === "status" || field.key === "status") && domainValue in adminDomainLabelKeys) {
    return formatAdminDomainLabel(domainValue as keyof typeof adminDomainLabelKeys, translator);
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function localizedEditorKind(field: AdminField, baseKey: string): LocalizedFieldKind {
  if (field.kind === "richText") return "richText";
  if (baseKey.toLowerCase().includes("description")) return "formattedText";
  if (field.kind === "textarea") return "textarea";
  return "text";
}

export function itemValue(item: AdminItem, key: string): JsonValue | undefined {
  return key.split(".").reduce<JsonValue | undefined>((current, segment) => {
    if (!current || typeof current !== "object" || Array.isArray(current)) return undefined;
    return current[segment];
  }, item);
}

export function initialCollectionForm(fields: AdminField[], item?: AdminItem | null) {
  return fields.reduce<Record<string, string>>((acc, field) => {
    const value = item?.[field.key];
    acc[field.key] =
      field.kind === "json"
        ? JSON.stringify(value ?? {}, null, 2)
        : value === undefined || value === null
          ? item
            ? ""
            : (field.defaultValue ?? "")
          : String(value);
    return acc;
  }, {});
}

export function collectionPayload(fields: AdminField[], form: Record<string, string>) {
  return fields.reduce<Record<string, unknown>>((acc, field) => {
    const value = form[field.key];
    if (value === "" && !field.required) {
      if (field.clearable) acc[field.key] = null;
      return acc;
    }
    if (field.kind === "number") acc[field.key] = Number(value);
    else if (field.kind === "boolean") acc[field.key] = value === "true";
    else if (field.kind === "json") acc[field.key] = value ? (JSON.parse(value) as unknown) : {};
    else acc[field.key] = value;
    return acc;
  }, {});
}
