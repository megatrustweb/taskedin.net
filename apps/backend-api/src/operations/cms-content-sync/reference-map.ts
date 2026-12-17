import type { NaturalKey, ReferenceDescriptor, SyncEntityKind } from "./contracts.js";

export const REFERENCE_TOKEN_PREFIX = "__TASKEDIN_REF_V1__:";

export interface SourceReferenceEntry {
  sourceId: string;
  kind: SyncEntityKind;
  naturalKey: NaturalKey;
}

export interface SourceReferenceRegistry {
  bySourceId: ReadonlyMap<string, SourceReferenceEntry>;
}

export interface RewrittenSourceValue {
  value: unknown;
  references: readonly ReferenceDescriptor[];
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const RECOGNIZED_REFERENCE_PROPERTY = /(?:PageId|MediaId|Ids)$/u;

export const createSourceReferenceRegistry = (
  entries: readonly SourceReferenceEntry[]
): SourceReferenceRegistry => {
  const bySourceId = new Map<string, SourceReferenceEntry>();
  for (const entry of entries) {
    if (bySourceId.has(entry.sourceId)) {
      throw new Error(`Duplicate source reference identifier: ${entry.sourceId}`);
    }
    bySourceId.set(entry.sourceId, entry);
  }
  return { bySourceId };
};

const isRecognizedReferencePath = (property: string | null): boolean =>
  property !== null && RECOGNIZED_REFERENCE_PROPERTY.test(property);

export const collectAndRewriteReferences = (
  input: unknown,
  registry: SourceReferenceRegistry
): RewrittenSourceValue => {
  const references: ReferenceDescriptor[] = [];

  const visit = (value: unknown, path: string, property: string | null): unknown => {
    if (typeof value === "string") {
      if (value.startsWith(REFERENCE_TOKEN_PREFIX)) {
        throw new Error(`Source value at ${path} uses the reserved reference token namespace`);
      }
      const known = registry.bySourceId.get(value);
      if (known) {
        references.push({
          path,
          sourceId: known.sourceId,
          kind: known.kind,
          naturalKey: known.naturalKey
        });
        return `${REFERENCE_TOKEN_PREFIX}${known.naturalKey}`;
      }
      if (UUID_PATTERN.test(value) && isRecognizedReferencePath(property)) {
        throw new Error(`Unknown database reference at ${path}`);
      }
      return value;
    }
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) {
      return value.map((item, index) => visit(item, `${path}/${index}`, property));
    }
    if (value !== null && typeof value === "object") {
      const result: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(value)) {
        const rewritten = visit(child, `${path}/${key}`, key);
        result[key] =
          key === "targetPageIds" &&
          Array.isArray(rewritten) &&
          rewritten.every((item) => typeof item === "string")
            ? [...rewritten].sort()
            : rewritten;
      }
      return result;
    }
    return value;
  };

  return { value: visit(input, "$", null), references };
};
