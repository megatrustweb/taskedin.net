import type { NavigationItem } from "../../../lib/types";
import { navigationTreeRows } from "../structure-state";

export function newMenuItem(items: NavigationItem[]): NavigationItem {
  return {
    id: `new-${crypto.randomUUID()}`,
    version: 0,
    parentId: null,
    ordering:
      Math.max(-1, ...items.filter((item) => !item.parentId).map((item) => item.ordering)) + 1,
    labelAr: "",
    labelEn: "",
    visibleInAr: true,
    visibleInEn: true,
    pageId: null,
    externalLinkId: null,
    url: null,
    metadata: { version: 1, presentation: "default" }
  };
}

// Promote children in place. Deleting one item never silently deletes a submenu.
export function removeMenuItem(items: NavigationItem[], item: NavigationItem): NavigationItem[] {
  const remaining = items.filter((row) => row.id !== item.id);
  if (!remaining.some((row) => row.parentId === item.id)) return remaining;
  const parentId = item.parentId ?? null;
  const positions = new Map(
    navigationTreeRows(items)
      .map((row) => row.item)
      .filter(
        (row) =>
          row.id !== item.id && ((row.parentId ?? null) === parentId || row.parentId === item.id)
      )
      .map((row, index) => [row.id, index])
  );
  return remaining.map((row) => {
    const ordering = positions.get(row.id);
    return ordering === undefined ? row : { ...row, parentId, ordering };
  });
}

// A retry can keep unsaved rows and use the new server identity of their saved parents.
export function restoreMenuDraft(
  items: NavigationItem[],
  accepted: NavigationItem[],
  createdIds: ReadonlyMap<string, string>
) {
  const current = new Map(accepted.map((row) => [row.id, row]));
  return items.map((item) => {
    const id = createdIds.get(item.id) ?? item.id;
    const parentId = createdIds.get(item.parentId ?? "") ?? item.parentId;
    const saved = current.get(id);
    if (!saved || saved === item) return parentId === item.parentId ? item : { ...item, parentId };
    return {
      ...item,
      id,
      parentId,
      version: saved.version,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt
    };
  });
}
