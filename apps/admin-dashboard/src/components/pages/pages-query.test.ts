import { describe, expect, it } from "vitest";
import { parsePagesQuery, serializePagesQuery } from "./pages-query";

describe("Pages query state", () => {
  it("ignores parent and malformed template filters on editorial lists", () => {
    const params = new URLSearchParams("parentId=parent&templateId=template&search=tasks");
    for (const scope of ["features", "blogs"] as const) {
      expect(serializePagesQuery(parsePagesQuery(params, "", scope))).toBe(
        "search=tasks&page=1&pageSize=20"
      );
    }
    expect(serializePagesQuery(parsePagesQuery(params))).toContain(
      "templateId=template&parentId=parent"
    );
  });

  it("preserves only the editorial filters supported by the current list", () => {
    const categoryId = "b2ac062c-c6ed-4143-b057-14aa89a72c4b";
    const tagId = "6714ccbe-dd86-4ddd-9505-35175cb455f8";
    const templateId = "6ef1a4c0-288e-4191-bad5-0323525bffc1";
    const params = new URLSearchParams({ categoryId, tagId, templateId });
    expect(serializePagesQuery(parsePagesQuery(params, "", "blogs"))).toBe(
      `templateId=${templateId}&categoryId=${categoryId}&tagId=${tagId}&page=1&pageSize=20`
    );
    expect(serializePagesQuery(parsePagesQuery(params, "", "features"))).toBe(
      `templateId=${templateId}&categoryId=${categoryId}&page=1&pageSize=20`
    );
    expect(serializePagesQuery(parsePagesQuery(params))).toBe(
      `templateId=${templateId}&page=1&pageSize=20`
    );
    expect(
      parsePagesQuery(new URLSearchParams("tagId=invalid"), "", "blogs").tagId
    ).toBeUndefined();
  });

  it("normalizes unsupported navigation values to stable defaults", () => {
    const state = parsePagesQuery(
      new URLSearchParams("status=INVALID&page=-4&pageSize=25&search=%20pricing%20")
    );

    expect(state).toEqual({
      status: "",
      templateId: "",
      parentId: "",
      search: "pricing",
      page: 1,
      pageSize: 20
    });
  });

  it("serializes filters with explicit backend pagination", () => {
    const query = serializePagesQuery({
      status: "DRAFT",
      templateId: "template-1",
      parentId: "parent-1",
      search: "terms",
      page: 2,
      pageSize: 50
    });

    expect(query).toBe(
      "status=DRAFT&templateId=template-1&parentId=parent-1&search=terms&page=2&pageSize=50"
    );
  });
});
