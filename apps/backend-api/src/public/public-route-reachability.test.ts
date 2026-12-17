import { describe, expect, it } from "vitest";

import { isRouteReachablePage } from "./public-route-reachability.js";

type PageNode = {
  id: string;
  parentId: string | null;
  status: "PUBLISHED";
};

function page(id: string, parentId: string | null): PageNode {
  return { id, parentId, status: "PUBLISHED" };
}

function map(...pages: PageNode[]) {
  return new Map(pages.map((candidate) => [candidate.id, candidate]));
}

describe("isRouteReachablePage", () => {
  it("accepts a published page with a complete ancestor chain", () => {
    const root = page("root", null);
    const parent = page("parent", root.id);
    const child = page("child", parent.id);

    expect(isRouteReachablePage(child, map(root, parent, child))).toBe(true);
  });

  it("accepts projection rows that include fields beyond the route contract", () => {
    const root = { ...page("root", null), slug: "home" };
    const child = { ...page("child", root.id), slug: "legal" };
    const pages = new Map([
      [root.id, root],
      [child.id, child]
    ]);

    expect(isRouteReachablePage(child, pages)).toBe(true);
  });

  it("rejects a missing ancestor", () => {
    const child = page("child", "missing-parent");

    expect(isRouteReachablePage(child, map(child))).toBe(false);
  });

  it("rejects a self-cycle", () => {
    const child = page("child", "child");

    expect(isRouteReachablePage(child, map(child))).toBe(false);
  });

  it("rejects a multi-node cycle", () => {
    const first = page("first", "second");
    const second = page("second", "third");
    const third = page("third", "first");

    expect(isRouteReachablePage(first, map(first, second, third))).toBe(false);
  });
});
