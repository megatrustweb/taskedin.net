import { describe, expect, it } from "vitest";
import type { NavigationItem } from "../../lib/types";
import {
  navigationTreeRows,
  moveSiblingOrder,
  navigationDestination,
  replaceNavigationDestination
} from "./structure-state";

const node = (id: string, ordering: number, parentId: string | null = null): NavigationItem => ({
  id,
  parentId,
  ordering,
  labelAr: `عربي ${id}`,
  labelEn: `English ${id}`,
  version: 4,
  visibleInAr: true,
  visibleInEn: true,
  pageId: null,
  url: "/old",
  externalLinkId: null
});
describe("navigation authoring state", () => {
  it("shows children beneath their owner regardless of the global order value", () => {
    const rows = navigationTreeRows([node("other", 1), node("child", 0, "root"), node("root", 0)]);
    expect(rows.map(({ item, depth }) => [item.id, depth])).toEqual([
      ["root", 0],
      ["child", 1],
      ["other", 0]
    ]);
  });
  it("moves only complete siblings and carries each optimistic version", () => {
    const source = [node("a", 0), node("b", 1), node("child", 0, "a")];
    expect(moveSiblingOrder(source, "b", -1)).toEqual([
      { id: "b", ordering: 0, expectedVersion: 4 },
      { id: "a", ordering: 1, expectedVersion: 4 }
    ]);
    expect(source[0]?.id).toBe("a");
    expect(moveSiblingOrder(source, "child", -1)).toBeNull();
  });
  it("keeps a retained page URL fallback until the destination is explicitly changed", () => {
    const existing = { ...node("a", 0), pageId: "page", url: "/retained" };
    expect(navigationDestination(existing, [])).toEqual({
      pageId: "page",
      externalLinkKey: "",
      link: ""
    });
    expect(existing.url).toBe("/retained");
    expect(
      replaceNavigationDestination(existing, { pageId: "", externalLinkKey: "trial", link: "" }, [
        { id: "external", key: "trial" }
      ])
    ).toMatchObject({
      pageId: null,
      url: null,
      externalLinkId: "external"
    });
  });
});
