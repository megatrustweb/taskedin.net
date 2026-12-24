import type { NavigationItem } from "../../lib/types";

type SiteRow = Pick<NavigationItem, "id" | "version" | "updatedAt" | "createdAt">;

// Saves (including partial saves) may advance a row's revision between edits.
// Restore only draft content. The latest accepted rows own identity and versions.
export function restoreSiteRows<T extends SiteRow>(snapshot: T[], accepted: T[]): T[] {
  const previous = new Map(snapshot.map((row) => [row.id, row]));
  return accepted.map((current) => {
    const row = previous.get(current.id);
    if (!row || row === current) return current;
    return {
      ...row,
      version: current.version,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt
    };
  });
}
