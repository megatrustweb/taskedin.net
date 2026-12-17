import type { NaturalKey, ReferenceDescriptor } from "./contracts.js";
import { buildNaturalKeyIndex } from "./natural-keys.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";

export type TargetReferenceMap = ReadonlyMap<NaturalKey, string>;

export const resolveTargetReferences = (
  snapshot: ContentSyncSnapshot,
  references: readonly ReferenceDescriptor[]
): TargetReferenceMap => {
  const index = buildNaturalKeyIndex(snapshot);
  const result = new Map<NaturalKey, string>();
  for (const reference of references) {
    const entry = index.byNaturalKey.get(reference.naturalKey);
    if (!entry) throw new Error(`Unresolved target reference: ${reference.naturalKey}`);
    result.set(reference.naturalKey, entry.sourceId);
  }
  return result;
};
