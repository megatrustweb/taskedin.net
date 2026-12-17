import { describe, expect, it } from "vitest";

import {
  applyBlocksRequestFailure,
  applyBlocksRequestSuccess,
  beginBlocksRequest,
  buildBlocksLibraryQuery,
  parseBlocksLibraryView,
  shouldShowBlocksGridSkeleton
} from "./blocks-library-view";

describe("parseBlocksLibraryView", () => {
  it("accepts the supported view values and otherwise defaults to table", () => {
    expect(parseBlocksLibraryView("grid")).toBe("grid");
    expect(parseBlocksLibraryView("table")).toBe("table");
    expect(parseBlocksLibraryView("unknown")).toBe("table");
    expect(parseBlocksLibraryView(null)).toBe("table");
  });
});

describe("Blocks Library request lifecycle", () => {
  it("requests preview projection only for grid view", () => {
    const shared = {
      category: "home",
      family: "hero",
      page: 2,
      pageFilter: "page-1",
      pageSize: 20,
      search: "hero",
      status: "ACTIVE" as const
    };

    expect(buildBlocksLibraryQuery({ ...shared, view: "grid" })).toBe(
      "?page=2&pageSize=20&search=hero&category=home&family=hero&status=ACTIVE&pageId=page-1&includePreview=true"
    );
    expect(buildBlocksLibraryQuery({ ...shared, view: "table" })).toBe(
      "?page=2&pageSize=20&search=hero&category=home&family=hero&status=ACTIVE&pageId=page-1"
    );
  });

  it("ignores both success and failure from superseded requests", () => {
    const initial = beginBlocksRequest(
      { data: null, error: null, identity: "", isLoading: false, requestId: 0 },
      "search=old&view=grid",
      1
    );
    const latest = beginBlocksRequest(initial, "search=new&view=grid", 2);

    expect(applyBlocksRequestSuccess(latest, "search=old&view=grid", 1, { items: ["old"] })).toBe(
      latest
    );
    expect(
      applyBlocksRequestFailure(latest, "search=old&view=grid", 1, new Error("late failure"))
    ).toBe(latest);
    expect(
      applyBlocksRequestSuccess(latest, "search=new&view=grid", 2, { items: ["new"] })
    ).toEqual({
      data: { items: ["new"] },
      error: null,
      identity: "search=new&view=grid",
      isLoading: false,
      requestId: 2
    });
  });

  it("rejects the first response when an A to B to A query sequence repeats its identity", () => {
    const empty = { data: null, error: null, identity: "", isLoading: false, requestId: 0 };
    const firstA = beginBlocksRequest(empty, "search=a&view=grid", 1);
    const requestB = beginBlocksRequest(firstA, "search=b&view=grid", 2);
    const latestA = beginBlocksRequest(requestB, "search=a&view=grid", 3);

    expect(
      applyBlocksRequestSuccess(latestA, "search=a&view=grid", 1, { items: ["stale-a"] })
    ).toBe(latestA);
    expect(
      applyBlocksRequestFailure(latestA, "search=a&view=grid", 1, new Error("stale-a-error"))
    ).toBe(latestA);
    expect(
      applyBlocksRequestSuccess(latestA, "search=a&view=grid", 3, { items: ["latest-a"] })
    ).toEqual({
      data: { items: ["latest-a"] },
      error: null,
      identity: "search=a&view=grid",
      isLoading: false,
      requestId: 3
    });
  });

  it("shows shaped cards instead of a false unavailable state while grid projection loads", () => {
    expect(
      shouldShowBlocksGridSkeleton({
        blocks: [{ preview: undefined }],
        isLoading: true,
        view: "grid"
      })
    ).toBe(true);
    expect(
      shouldShowBlocksGridSkeleton({
        blocks: [{ preview: { renderer: { key: "hero" } } }],
        isLoading: true,
        view: "grid"
      })
    ).toBe(false);
    expect(
      shouldShowBlocksGridSkeleton({
        blocks: [{ preview: undefined }],
        isLoading: true,
        view: "table"
      })
    ).toBe(false);
  });
});
