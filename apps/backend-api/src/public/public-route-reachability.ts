export function isRouteReachablePage<T extends { id: string; parentId: string | null }>(
  page: T,
  pagesById: ReadonlyMap<string, T>
): boolean {
  const visited = new Set<string>();
  let current = page;

  while (true) {
    if (visited.has(current.id)) return false;
    visited.add(current.id);
    if (!current.parentId) return true;

    const parent = pagesById.get(current.parentId);
    if (!parent) return false;
    current = parent;
  }
}
