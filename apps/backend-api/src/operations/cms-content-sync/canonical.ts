import { createHash } from "node:crypto";

const SEMANTICALLY_IGNORED_FIELDS = new Set([
  "id",
  "createdById",
  "updatedById",
  "uploadedById",
  "createdAt",
  "updatedAt",
  "storageProvider",
  "bucket",
  "publicUrl",
  "version"
]);

const normalize = (value: unknown, omitEnvironmentFields: boolean): unknown => {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new Error("Canonical JSON does not support non-finite numbers");
    return value;
  }
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => normalize(item, omitEnvironmentFields));
  if (typeof value === "object") {
    if (typeof (value as { toJSON?: unknown }).toJSON === "function") {
      return normalize((value as { toJSON(): unknown }).toJSON(), omitEnvironmentFields);
    }
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value as object).sort()) {
      if (omitEnvironmentFields && SEMANTICALLY_IGNORED_FIELDS.has(key)) continue;
      const child = (value as Record<string, unknown>)[key];
      if (child === undefined || typeof child === "function" || typeof child === "symbol") continue;
      result[key] = normalize(child, omitEnvironmentFields);
    }
    return result;
  }
  throw new Error(`Canonical JSON does not support ${typeof value}`);
};

export const canonicalStringify = (value: unknown): string => {
  const result = JSON.stringify(normalize(value, false));
  if (result === undefined) throw new Error("Canonical JSON requires a serializable root value");
  return result;
};

export const sha256Hex = (value: string | Uint8Array): string =>
  createHash("sha256").update(value).digest("hex");

export const semanticFingerprint = (value: unknown): string =>
  sha256Hex(JSON.stringify(normalize(value, true)));
