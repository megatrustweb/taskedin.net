import { describe, expect, it } from "vitest";
import { mediaSelect, projectPublicMedia, toPublicMedia } from "./public-media.js";

const upload = "/uploads/media/11111111-1111-4111-8111-111111111111";
const image = {
  id: "device",
  publicUrl: upload + ".webp",
  mimeType: "image/webp",
  updatedAt: new Date("2026-12-24T00:00:00.123Z")
};

describe("public library image revisions", () => {
  it("selects the update time and changes only the revision when the file is replaced", () => {
    expect(mediaSelect()).toHaveProperty("updatedAt", true);
    const original = {
      ...image,
      fileName: "Hero device.webp",
      metadata: { imageRevision: 42, variants: [] },
      storageKey: "private",
      updatedById: "editor"
    };
    const expected = {
      id: image.id,
      url: upload + "/hero-device.webp",
      mimeType: image.mimeType,
      altTextAr: "",
      altTextEn: "",
      variants: [],
      imageRevision: image.updatedAt.getTime()
    };
    expect(projectPublicMedia([image.id], [original])).toEqual([expected]);
    const updatedAt = new Date(expected.imageRevision + 1);
    expect(toPublicMedia({ ...original, updatedAt })).toEqual({
      ...expected,
      imageRevision: updatedAt.getTime()
    });
  });

  it.each([
    [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"],
    [".png", "image/png"],
    ["/device.webp", "image/webp"],
    ["/" + encodeURIComponent("جهاز") + ".avif", "image/avif"]
  ])("keeps the original or named URL for %s", (suffix, mimeType) => {
    const publicUrl = upload + suffix;
    expect(toPublicMedia({ ...image, publicUrl, mimeType })).toMatchObject({
      url: publicUrl,
      imageRevision: image.updatedAt.getTime()
    });
  });

  it("versions editable design artwork even when the storage key contains a checksum", () => {
    const publicUrl = "/uploads/public-design/" + "a".repeat(64) + ".webp";
    expect(toPublicMedia({ ...image, publicUrl })).toMatchObject({
      url: publicUrl,
      imageRevision: image.updatedAt.getTime()
    });
  });

  it.each([
    { publicUrl: "https://cdn.example.test" + image.publicUrl },
    { publicUrl: "/uploads/media/not-a-uuid.webp" },
    { publicUrl: upload + "/extra/name.webp" },
    { publicUrl: upload + "/bad%20name.webp" },
    { publicUrl: image.publicUrl + "?signed=1" },
    { publicUrl: image.publicUrl + "#fragment" },
    { publicUrl: upload + ".svg", mimeType: "image/svg+xml" },
    { publicUrl: upload + ".pdf", mimeType: "application/pdf" },
    { publicUrl: upload + ".png" },
    { mimeType: "image/svg+xml" },
    { updatedAt: undefined },
    { updatedAt: new Date(0) },
    { updatedAt: new Date(-1) },
    { updatedAt: new Date(Number.NaN) },
    { updatedAt: image.updatedAt.toISOString() }
  ])("preserves the unversioned fallback for %j", (overrides) => {
    const result = toPublicMedia({ ...image, ...overrides });
    expect(result).not.toBeNull();
    expect(result).not.toHaveProperty("imageRevision");
  });

  it("leaves managed variants in control of responsive delivery", () => {
    const variants = [
      { url: "/uploads/preview.webp", mimeType: image.mimeType, width: 320, height: 180 }
    ];
    const result = toPublicMedia({ ...image, metadata: { variants } });
    expect(result?.variants).toEqual(variants);
    expect(result).not.toHaveProperty("imageRevision");
  });
});
