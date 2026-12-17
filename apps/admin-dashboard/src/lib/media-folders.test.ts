import { describe, expect, it } from "vitest";
import {
  folderAncestors,
  folderDescendantIds,
  mediaFolderOptions,
  mediaFolderPath
} from "./media-folders";
import type { MediaFolder } from "./types";

const folders: MediaFolder[] = [
  { id: "root", name: "Projects", parentId: null, createdAt: "", updatedAt: "" },
  { id: "child", name: "Website", parentId: "root", createdAt: "", updatedAt: "" },
  { id: "leaf", name: "Hero", parentId: "child", createdAt: "", updatedAt: "" },
  { id: "other", name: "Archive", parentId: null, createdAt: "", updatedAt: "" }
];

describe("media folder hierarchy", () => {
  it("builds stable hierarchical paths and options", () => {
    expect(mediaFolderPath(folders, "leaf")).toBe("Media / Projects / Website / Hero");
    expect(folderAncestors(folders, "leaf").map((folder) => folder.id)).toEqual([
      "root",
      "child",
      "leaf"
    ]);
    expect(mediaFolderOptions(folders).map((option) => option.path)).toEqual([
      "Archive",
      "Projects",
      "Projects / Website",
      "Projects / Website / Hero"
    ]);
    expect(mediaFolderOptions(folders).map((option) => option.label)).toEqual([
      "Archive",
      "Projects",
      "- Website",
      "-- Hero"
    ]);
  });

  it("excludes a moving folder and all descendants from destinations", () => {
    expect([...folderDescendantIds(folders, "root")]).toEqual(["child", "leaf"]);
    expect(mediaFolderOptions(folders, "root").map((option) => option.folder.id)).toEqual([
      "other"
    ]);
  });

  it("localizes library roots without changing authored folder names", () => {
    expect(mediaFolderPath(folders, "leaf", { root: "الوسائط", unfiled: "غير مصنفة" })).toBe(
      "الوسائط / Projects / Website / Hero"
    );
    expect(mediaFolderPath(folders, null, { root: "الوسائط", unfiled: "غير مصنفة" })).toBe(
      "الوسائط / غير مصنفة"
    );
  });
});
