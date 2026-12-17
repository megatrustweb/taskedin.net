import { describe, expect, it } from "vitest";

import { collectAndRewriteReferences, createSourceReferenceRegistry } from "./reference-map.js";

const pageId = "11111111-1111-4111-8111-111111111111";
const mediaId = "22222222-2222-4222-8222-222222222222";
const faqId = "33333333-3333-4333-8333-333333333333";
const stableItemId = "44444444-4444-4444-8444-444444444444";

const registry = createSourceReferenceRegistry([
  { sourceId: pageId, kind: "page", naturalKey: "page:HOME:home" },
  { sourceId: mediaId, kind: "media", naturalKey: "media:brand/logo.svg" },
  { sourceId: faqId, kind: "faq-item", naturalKey: "faq-item:general:0:hash" }
]);

describe("source CMS reference rewriting", () => {
  it("rewrites exact registered IDs in nested objects and arrays", () => {
    const result = collectAndRewriteReferences(
      {
        hero: { primaryPageId: pageId, media: { imageMediaId: mediaId } },
        relatedIds: [faqId],
        arbitraryKnownValue: mediaId
      },
      registry
    );

    expect(result.value).toEqual({
      hero: {
        primaryPageId: "__TASKEDIN_REF_V1__:page:HOME:home",
        media: { imageMediaId: "__TASKEDIN_REF_V1__:media:brand/logo.svg" }
      },
      relatedIds: ["__TASKEDIN_REF_V1__:faq-item:general:0:hash"],
      arbitraryKnownValue: "__TASKEDIN_REF_V1__:media:brand/logo.svg"
    });
    expect(result.references.map(({ sourceId }) => sourceId).sort()).toEqual(
      [pageId, mediaId, faqId, mediaId].sort()
    );
  });

  it("preserves UUID-shaped stable item IDs and external-link keys", () => {
    const result = collectAndRewriteReferences(
      { itemId: stableItemId, externalLinkKey: "free-trial", externalLinkKeys: ["support"] },
      registry
    );
    expect(result.value).toEqual({
      itemId: stableItemId,
      externalLinkKey: "free-trial",
      externalLinkKeys: ["support"]
    });
  });

  it("serializes Date values as ISO strings while walking record data", () => {
    const publishedAt = new Date("2026-09-30T12:30:00.000Z");

    const result = collectAndRewriteReferences({ publishedAt, scheduledAt: null }, registry);

    expect(result.value).toEqual({
      publishedAt: "2026-09-30T12:30:00.000Z",
      scheduledAt: null
    });
    expect(result.references).toEqual([]);
  });

  it.each([
    [{ destinationPageId: stableItemId }, "destinationPageId"],
    [{ imageMediaId: stableItemId }, "imageMediaId"],
    [{ relatedIds: [stableItemId] }, "relatedIds"]
  ])("rejects an unknown UUID at a recognized database-reference path", (value, path) => {
    expect(() => collectAndRewriteReferences(value, registry)).toThrow(path);
  });

  it("rewrites locale-specific popup media references", () => {
    const result = collectAndRewriteReferences(
      { mediaIdAr: mediaId, mediaIdEn: mediaId },
      registry
    );

    expect(result.value).toEqual({
      mediaIdAr: "__TASKEDIN_REF_V1__:media:brand/logo.svg",
      mediaIdEn: "__TASKEDIN_REF_V1__:media:brand/logo.svg"
    });
    expect(result.references.map(({ path }) => path)).toEqual(["$/mediaIdAr", "$/mediaIdEn"]);
  });

  it("canonicalizes Popup target Page sets after reference rewriting", () => {
    const result = collectAndRewriteReferences({ targetPageIds: [pageId, faqId] }, registry);

    expect(result.value).toEqual({
      targetPageIds: [
        "__TASKEDIN_REF_V1__:faq-item:general:0:hash",
        "__TASKEDIN_REF_V1__:page:HOME:home"
      ]
    });
  });

  it("rejects values that collide with the reference token namespace", () => {
    expect(() =>
      collectAndRewriteReferences({ label: "__TASKEDIN_REF_V1__:not-a-real-key" }, registry)
    ).toThrow(/reserved reference token/u);
  });
});
