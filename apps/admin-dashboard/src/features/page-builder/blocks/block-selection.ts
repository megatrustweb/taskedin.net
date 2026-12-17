import type { BlockSummary } from "../types";

export function selectedBlockKeys(
  blocks: readonly Pick<BlockSummary, "id" | "key">[],
  selectedIds: ReadonlySet<string>
): string[] {
  return blocks.filter((block) => selectedIds.has(block.id)).map((block) => block.key);
}

export function reconcileBlockSelection({
  availableIds,
  filtersChanged,
  selectedIds
}: {
  availableIds: ReadonlySet<string>;
  filtersChanged: boolean;
  selectedIds: ReadonlySet<string>;
}): Set<string> {
  if (filtersChanged) return new Set();
  return new Set([...selectedIds].filter((id) => availableIds.has(id)));
}
