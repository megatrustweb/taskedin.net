import { describe, expect, it } from "vitest";
import type { SectionEditorValue } from "./types";
import { imageForField, updateImage, withImageChange } from "./localized-image-state";

const path = ["logos", "logo", "mediaId"];
const logo = { id: "logo", mediaId: "original" };
const content = { logos: [logo, { id: "extra" }] };
const entry = { path, mediaIdEn: "original", mediaIdAr: "alternate" };
const original: SectionEditorValue = {
  contentAr: content,
  contentEn: content,
  config: { localizedImages: [entry] },
  status: "ACTIVE"
};

describe("localized images in section history", () => {
  it("keeps locale changes independent and shares the active image in one edit", () => {
    expect(imageForField(original.config, path)).toEqual(entry);
    expect(updateImage(entry, "en", "replacement")).toEqual({ ...entry, mediaIdEn: "replacement" });
    expect(updateImage(entry, "ar", "")).toEqual({ path, mediaIdEn: "original" });
    const shared = { logos: [{ ...logo, mediaId: "alternate" }] };
    const next = { ...original, contentAr: shared, contentEn: shared };
    expect(withImageChange(original, next, { path })).toEqual({ ...next, config: {} });
    expect(original.config.localizedImages).toEqual([entry]);
  });

  it("keeps nested overrides on reordering and removes them on deletion or icon reset", () => {
    for (const logos of [[], [{ id: "logo", mediaId: "" }]]) {
      const next = { ...original, contentEn: { logos }, contentAr: { logos } };
      expect(withImageChange(original, next).config).toEqual({});
    }
    const reordered = { ...original, contentEn: { logos: [...content.logos].reverse() } };
    expect(withImageChange(original, reordered)).toEqual(reordered);
  });

  it("upgrades Split Hero overrides only when its media field changes", () => {
    const config = { mediaId: "shared", mediaIdAr: "ar-image" };
    const field = ["mediaId"];
    const old = { ...original, config };
    const saved = imageForField(config, field);
    expect(saved).toEqual({ path: field, mediaIdEn: "shared", mediaIdAr: "ar-image" });
    expect(withImageChange(old, old, { path: field, entry: saved }).config).toEqual({
      mediaId: "shared",
      localizedImages: [saved]
    });
    expect(withImageChange(old, old).config).toEqual(config);
  });
});
