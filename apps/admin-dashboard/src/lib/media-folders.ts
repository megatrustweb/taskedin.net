import type { MediaFolder } from "./types";

export interface MediaFolderOption {
  depth: number;
  folder: MediaFolder;
  label: string;
  path: string;
}

export function folderChildren(folders: readonly MediaFolder[], parentId: string | null) {
  return folders
    .filter((folder) => (folder.parentId ?? null) === parentId)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function folderAncestors(folders: readonly MediaFolder[], folderId: string | null) {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const result: MediaFolder[] = [];
  const visited = new Set<string>();
  let currentId = folderId;
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const folder = byId.get(currentId);
    if (!folder) break;
    result.unshift(folder);
    currentId = folder.parentId ?? null;
  }
  return result;
}

export function folderDescendantIds(folders: readonly MediaFolder[], folderId: string) {
  const ids = new Set<string>();
  const visit = (parentId: string) => {
    for (const child of folderChildren(folders, parentId)) {
      ids.add(child.id);
      visit(child.id);
    }
  };
  visit(folderId);
  return ids;
}

export function mediaFolderOptions(
  folders: readonly MediaFolder[],
  excludedFolderId?: string
): MediaFolderOption[] {
  const excluded = excludedFolderId
    ? new Set([excludedFolderId, ...folderDescendantIds(folders, excludedFolderId)])
    : new Set<string>();
  const options: MediaFolderOption[] = [];

  const visit = (parentId: string | null, depth: number, parentPath: string) => {
    for (const folder of folderChildren(folders, parentId)) {
      const path = parentPath ? `${parentPath} / ${folder.name}` : folder.name;
      if (!excluded.has(folder.id)) {
        options.push({
          depth,
          folder,
          label: `${"-".repeat(depth)}${depth ? " " : ""}${folder.name}`,
          path
        });
      }
      visit(folder.id, depth + 1, path);
    }
  };

  visit(null, 0, "");
  return options;
}

export function mediaFolderPath(
  folders: readonly MediaFolder[],
  folderId: string | null,
  labels: Readonly<{ root: string; unfiled: string }> = { root: "Media", unfiled: "Unfiled" }
) {
  if (!folderId) return `${labels.root} / ${labels.unfiled}`;
  const names = folderAncestors(folders, folderId).map((folder) => folder.name);
  return names.length
    ? `${labels.root} / ${names.join(" / ")}`
    : `${labels.root} / ${labels.unfiled}`;
}
