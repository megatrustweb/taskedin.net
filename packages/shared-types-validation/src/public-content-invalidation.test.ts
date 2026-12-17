import { describe, expect, it } from "vitest";
import {
  publicContentChangeSchema,
  publicPathTag,
  tagsForPublicChange,
  publicDataTags
} from "./public-content-invalidation.js";

const change = {
  version: 1,
  id: "35511513-b33f-43ee-96fc-f22cadfd2b16",
  occurredAt: "2026-10-18T12:00:00.000Z",
  scope: "pages",
  pageIds: [],
  paths: ["/features/one", "/en/features/one"],
  collections: [],
  shellScopes: [],
  structural: false,
  routesChanged: false
} as const;
describe("public dependency invalidation", () => {
  it("uses route tags for selected popup targets and a global popup tag for all-page campaigns", () => {
    const selected = publicContentChangeSchema.parse({
      ...change,
      scope: "popups",
      pageIds: [change.id]
    });
    expect(tagsForPublicChange(selected)).not.toContain("public:popups");
    expect(tagsForPublicChange(selected)).toContain(publicPathTag(change.paths[1]));
    expect(tagsForPublicChange({ ...selected, pageIds: [] })).toContain("public:popups");
    expect(tagsForPublicChange({ ...selected, paths: [] })).toContain("public:popups");
  });
  it("invalidates both locale paths without routine global eviction", () => {
    const event = publicContentChangeSchema.parse(change);
    expect(tagsForPublicChange(event)).toEqual(change.paths.map(publicPathTag));
    expect(publicPathTag("/features/one")).toMatch(/^public:path:[a-f0-9]{16}$/);
    expect(publicPathTag("/features/one")).not.toBe(publicPathTag("/en/features/one"));
  });
  it("requires an explicit allowed structural reason", () => {
    expect(publicContentChangeSchema.safeParse({ ...change, structural: true }).success).toBe(
      false
    );
    expect(
      publicContentChangeSchema.safeParse({ ...change, structuralReason: "routine-save" }).success
    ).toBe(false);
    expect(
      tagsForPublicChange(
        publicContentChangeSchema.parse({
          ...change,
          structural: true,
          structuralReason: "default-language"
        })
      )
    ).toContain("public:all:v1");
  });
  it("shares bootstrap dependencies with embedded page responses", () => {
    const event = publicContentChangeSchema.parse({
      ...change,
      scope: "navigation",
      paths: [],
      shellScopes: ["navigation"]
    });
    expect(tagsForPublicChange(event)).toContain("public:shell:navigation");
    expect(publicDataTags("page", "/features/one")).toContain("public:shell:navigation");
    expect(publicDataTags("bootstrap")).toContain("public:shell:navigation");
  });
  it("uses collection tags across blog filters and pagination", () => {
    expect(publicDataTags("blog")).toContain("public:collection:blog");
    expect(
      tagsForPublicChange(
        publicContentChangeSchema.parse({ ...change, scope: "collections", collections: ["blog"] })
      )
    ).toContain("public:collection:blog");
  });
  it.each([
    { tags: ["free-tag"] },
    { url: "https://invalid.test" },
    { paths: ["/api/auth"] },
    { paths: ["/blogs?page=2"] },
    { paths: Array(101).fill("/") }
  ])("rejects untrusted or oversized fields %j", (extra) => {
    expect(publicContentChangeSchema.safeParse({ ...change, ...extra }).success).toBe(false);
  });
});
