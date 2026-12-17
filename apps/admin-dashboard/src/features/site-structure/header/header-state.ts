import {
  publicHeaderConfigSchema,
  publicNavigationMetadataSchema,
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl,
  type PublicHeaderConfig
} from "@taskedin/shared-types-validation";
import type { NavigationItem } from "../../../lib/types";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { navigationTreeRows } from "../structure-state";

export type HeaderDraft = { navigation: NavigationItem[]; header?: PublicHeaderConfig };
type Reorder = { id: string; ordering: number; expectedVersion: number }[];
type Writer = {
  update: (
    id: string,
    payload: ReturnType<typeof editableItem> & { expectedVersion: number }
  ) => Promise<NavigationItem>;
  reorder: (items: Reorder) => Promise<NavigationItem[]>;
  saveHeader: (header: PublicHeaderConfig) => Promise<void>;
};
function editableItem({
  labelAr,
  labelEn,
  visibleInAr,
  visibleInEn,
  pageId,
  externalLinkId,
  parentId,
  url,
  metadata
}: NavigationItem) {
  return {
    labelAr,
    labelEn,
    visibleInAr,
    visibleInEn,
    pageId,
    externalLinkId,
    parentId,
    url,
    metadata: metadata ?? {}
  };
}

export function validateHeader(draft: HeaderDraft) {
  for (const item of draft.navigation) {
    const { labelAr, labelEn, pageId, externalLinkId, url, metadata } = item;
    if (
      !labelAr.trim() ||
      !labelEn.trim() ||
      labelAr.length > 500 ||
      labelEn.length > 500 ||
      (!pageId && !externalLinkId && !url) ||
      (pageId && externalLinkId) ||
      (url && !sanitizePublicHttpUrl(url) && !sanitizePublicInternalUrl(url)) ||
      !publicNavigationMetadataSchema.safeParse(metadata ?? {}).success
    )
      return {
        id: item.id,
        language:
          !labelAr.trim() || labelAr.length > 500
            ? ("ar" as const)
            : !labelEn.trim() || labelEn.length > 500
              ? ("en" as const)
              : undefined
      };
  }
  if (draft.header && !publicHeaderConfigSchema.safeParse(draft.header).success)
    return { id: null };
  return null;
}

export function replaceItem(items: NavigationItem[], next: NavigationItem) {
  const previous = items.find((row) => row.id === next.id);
  if (previous?.parentId !== next.parentId) {
    const siblings = items.filter((row) => row.parentId === next.parentId && row.id !== next.id);
    next = { ...next, ordering: Math.max(-1, ...siblings.map((row) => row.ordering)) + 1 };
  }
  return items.map((row) => (row.id === next.id ? next : row));
}

function orderGroups(items: NavigationItem[]) {
  const groups = new Map<string | null, NavigationItem[]>();
  for (const { item } of navigationTreeRows(items)) {
    const key = item.parentId ?? null;
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return groups;
}

// Keep server versions for successful patches. A retry must never replay them or
// adopt someone else's concurrent edits from a different sibling group.
export async function persistHeader(baseline: HeaderDraft, draft: HeaderDraft, writer: Writer) {
  let accepted = baseline;
  try {
    for (const { item } of navigationTreeRows(draft.navigation)) {
      const current = accepted.navigation.find((row) => row.id === item.id)!;
      if (sameEditorBaseline(editableItem(item), editableItem(current))) continue;
      const saved = await writer.update(item.id, {
        ...editableItem(item),
        expectedVersion: current.version
      });
      accepted = {
        ...accepted,
        navigation: accepted.navigation.map((row) => (row.id === item.id ? saved : row))
      };
    }
    for (const [parent, rows] of orderGroups(draft.navigation)) {
      const siblings = orderGroups(accepted.navigation).get(parent);
      if (rows.every((row, index) => siblings?.[index]?.id === row.id)) continue;
      const items = rows.map(({ id }, ordering) => ({
        id,
        ordering,
        expectedVersion: accepted.navigation.find((row) => row.id === id)!.version
      }));
      const response = await writer.reorder(items);
      const saved = new Map(
        response.filter((row) => (row.parentId ?? null) === parent).map((row) => [row.id, row])
      );
      accepted = {
        ...accepted,
        navigation: accepted.navigation.map((row) => saved.get(row.id) ?? row)
      };
    }
    if (draft.header && !sameEditorBaseline(draft.header, baseline.header)) {
      await writer.saveHeader(draft.header);
      accepted = { ...accepted, header: draft.header };
    }
    return { accepted, remaining: accepted, error: null };
  } catch (error) {
    return { accepted, remaining: draft, error };
  }
}
