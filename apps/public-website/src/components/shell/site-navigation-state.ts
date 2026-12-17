export const DESKTOP_NAVIGATION_MEDIA_QUERY = "(min-width: 840px)";

export function branchIds<T extends { children: readonly T[]; id: string }>(item: T): string[] {
  return [item.id, ...item.children.flatMap(branchIds)];
}

export function navigationBranches<T extends { children: readonly T[]; id: string }>(
  items: readonly T[]
): Readonly<Record<string, readonly string[]>> {
  const branches: Record<string, readonly string[]> = {};
  for (const item of items) {
    branches[item.id] = branchIds(item);
    Object.assign(branches, navigationBranches(item.children));
  }
  return branches;
}

export function nextGroupActivation(
  openIds: ReadonlySet<string>,
  branch: readonly string[],
  renderedOpen: boolean
): ReadonlySet<string> {
  const next = new Set(openIds);
  const id = branch[0];
  if (!id) return next;

  if (renderedOpen) {
    for (const branchId of branch) next.delete(branchId);
  } else {
    next.add(id);
  }

  return next;
}

export function groupActivationRenderedOpen(
  pointerDownOpen: boolean | null,
  clickTimeOpen: boolean
): boolean {
  return pointerDownOpen ?? clickTimeOpen;
}

export function closeDeepestOpenBranch(
  openIds: ReadonlySet<string>,
  openOrder: readonly string[],
  branches: Readonly<Record<string, readonly string[]>>
): { closedId: string | null; openIds: ReadonlySet<string>; openOrder: string[] } {
  const closedId = [...openOrder].reverse().find((id) => openIds.has(id)) ?? null;
  if (!closedId) return { closedId, openIds: new Set(openIds), openOrder: [...openOrder] };

  const closedBranch = new Set(branches[closedId] ?? [closedId]);
  return {
    closedId,
    openIds: new Set([...openIds].filter((id) => !closedBranch.has(id))),
    openOrder: openOrder.filter((id) => !closedBranch.has(id))
  };
}

export function navigationActivationKeepsPageOpen({
  altKey = false,
  button = 0,
  ctrlKey = false,
  currentHref,
  download = false,
  href,
  metaKey = false,
  shiftKey = false,
  target = ""
}: Readonly<{
  altKey?: boolean;
  button?: number;
  ctrlKey?: boolean;
  currentHref?: string;
  download?: boolean;
  href?: string;
  metaKey?: boolean;
  shiftKey?: boolean;
  target?: string;
}>): boolean {
  if (!navigationActivationShouldClose(button)) return false;
  if (button === 1) return true;

  const normalizedTarget = target.trim().toLowerCase();
  return (
    altKey ||
    ctrlKey ||
    metaKey ||
    shiftKey ||
    download ||
    (normalizedTarget !== "" && normalizedTarget !== "_self") ||
    isSameDocumentNavigation(href, currentHref)
  );
}

export function navigationActivationShouldClose(button = 0): boolean {
  return button === 0 || button === 1;
}

function isSameDocumentNavigation(href?: string, currentHref?: string): boolean {
  if (!href || !currentHref) return false;

  try {
    const current = new URL(currentHref);
    const destination = new URL(href, current);
    return (
      destination.origin === current.origin &&
      destination.pathname === current.pathname &&
      destination.search === current.search
    );
  } catch {
    return false;
  }
}
