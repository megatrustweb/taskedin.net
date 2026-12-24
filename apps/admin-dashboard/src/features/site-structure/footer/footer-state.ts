import {
  publicFooterContentSchema,
  legacyPublicFooterContentSchema
} from "@taskedin/shared-types-validation";
import type { JsonObject, JsonValue } from "../../../lib/types";

export type FooterLanguage = "ar" | "en";
export type FooterDocuments = Record<FooterLanguage, JsonObject>;
export type FooterPath = readonly (string | number)[];
const editorKeys = new WeakMap<object, string>();
export function footerEditorRowKey(row: JsonObject): string {
  if (typeof row.id === "string") return row.id;
  let key = editorKeys.get(row);
  if (!key) {
    key = newFooterId();
    editorKeys.set(row, key);
  }
  return key;
}

export function footerFormat(value: JsonObject): "structured" | "legacy" | "retained" {
  if (value.version === 1 && publicFooterContentSchema.safeParse(value).success)
    return "structured";
  if (legacyPublicFooterContentSchema.safeParse(value).success) return "legacy";
  return "retained";
}

export function readFooterPath(value: JsonObject, path: FooterPath): JsonValue | undefined {
  let current: JsonValue | undefined = value;
  for (const key of path) {
    if (!current || typeof current !== "object") return undefined;
    current =
      typeof key === "number" && Array.isArray(current)
        ? current[key]
        : !Array.isArray(current)
          ? current[String(key)]
          : undefined;
  }
  return current;
}

export function writeFooterPath(
  source: FooterDocuments,
  language: FooterLanguage,
  path: FooterPath,
  value: JsonValue | undefined
): FooterDocuments {
  const set = (current: JsonValue | undefined, remaining: FooterPath): JsonValue | undefined => {
    if (!remaining.length) {
      // A destination switch replaces a whole legacy row, including rows without a stored ID.
      if (current && typeof current === "object" && value && typeof value === "object") {
        const key = editorKeys.get(current);
        if (key) editorKeys.set(value, key);
      }
      return value;
    }
    const [key, ...rest] = remaining;
    if (typeof key === "number") {
      const copy = Array.isArray(current) ? [...current] : [];
      copy[key] = set(copy[key], rest) ?? null;
      return copy;
    }
    const copy: JsonObject =
      current && typeof current === "object" && !Array.isArray(current) ? { ...current } : {};
    if (current && typeof current === "object") {
      const key = editorKeys.get(current);
      if (key) editorKeys.set(copy, key);
    }
    const next = set(copy[key!], rest);
    if (next === undefined) delete copy[key!];
    else copy[key!] = next;
    return copy;
  };
  return { ...source, [language]: set(source[language], path) as JsonObject };
}

export function footerRows(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is JsonObject => !!item && typeof item === "object" && !Array.isArray(item)
      )
    : [];
}

export function moveFooterRow<T>(rows: readonly T[], index: number, direction: -1 | 1): T[] {
  const copy = [...rows];
  const target = index + direction;
  if (index < 0 || index >= rows.length || target < 0 || target >= rows.length) return copy;
  [copy[index], copy[target]] = [copy[target]!, copy[index]!];
  return copy;
}

export function newFooterId() {
  return `footer-${crypto.randomUUID()}`;
}
