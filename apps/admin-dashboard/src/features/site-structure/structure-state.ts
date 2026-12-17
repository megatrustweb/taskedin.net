import type { CtaFieldBindings } from "../../components/cta/destination-picker-state";
import type { NavigationItem } from "../../lib/types";

export function navigationTreeRows(items: NavigationItem[]) {
  const sorted = [...items].sort((a, b) => a.ordering - b.ordering || a.id.localeCompare(b.id));
  const rows: { item: NavigationItem; depth: number }[] = [];
  const visited = new Set<string>();
  const append = (item: NavigationItem, depth: number) => {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    rows.push({ item, depth });
    sorted
      .filter((child) => child.parentId === item.id)
      .forEach((child) => append(child, depth + 1));
  };
  sorted
    .filter((item) => !item.parentId || !items.some((parent) => parent.id === item.parentId))
    .forEach((item) => append(item, 0));
  sorted.forEach((item) => append(item, 0));
  return rows;
}

export function navigationDescendants(items: NavigationItem[], id: string): Set<string> {
  const result = new Set([id]);
  for (let size = -1; size !== result.size; ) {
    size = result.size;
    items.forEach((item) => {
      if (item.parentId && result.has(item.parentId)) result.add(item.id);
    });
  }
  return result;
}

export function moveSiblingOrder(
  items: { id: string; ordering: number; version: number; parentId?: string | null }[],
  id: string,
  direction: -1 | 1
) {
  const current = items.find((item) => item.id === id);
  if (!current) return null;
  const siblings = items
    .filter((item) => (item.parentId ?? null) === (current.parentId ?? null))
    .sort((a, b) => a.ordering - b.ordering || a.id.localeCompare(b.id));
  const index = siblings.findIndex((item) => item.id === id);
  const target = index + direction;
  if (target < 0 || target >= siblings.length) return null;
  [siblings[index], siblings[target]] = [siblings[target]!, siblings[index]!];
  return siblings.map((item, ordering) => ({
    id: item.id,
    ordering,
    expectedVersion: item.version
  }));
}

export function navigationDestination(
  item: Pick<NavigationItem, "pageId" | "externalLinkId" | "url">,
  links: { id: string; key: string }[]
): CtaFieldBindings {
  if (item.pageId) return { pageId: item.pageId, externalLinkKey: "", link: "" };
  if (item.externalLinkId)
    return {
      pageId: "",
      externalLinkKey: links.find((link) => link.id === item.externalLinkId)?.key ?? "",
      link: ""
    };
  return { pageId: "", externalLinkKey: "", link: item.url ?? "" };
}

export function replaceNavigationDestination<
  T extends Pick<NavigationItem, "pageId" | "externalLinkId" | "url">
>(item: T, value: CtaFieldBindings, links: { id: string; key: string }[]): T {
  return {
    ...item,
    pageId: value.pageId || null,
    url: value.link || null,
    externalLinkId: links.find((link) => link.key === value.externalLinkKey)?.id ?? null
  };
}
