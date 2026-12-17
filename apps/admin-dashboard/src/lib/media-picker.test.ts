import { describe, expect, it } from "vitest";
import {
  filterMediaItems,
  formatDimensions,
  formatFileSize,
  mediaCategoryLabelKey,
  mediaFileTypeLabelKey,
  mediaUploadValidation,
  mediaUsageTypeLabelKey,
  resolveMediaUrl
} from "./media-picker";
import type { MediaFile } from "./types";

const media: MediaFile[] = [
  {
    id: "1",
    storageProvider: "LOCAL_PLACEHOLDER",
    storageKey: "local/logo.webp",
    fileName: "logo.webp",
    publicUrl: "/local/logo.webp",
    mimeType: "image/webp",
    fileSize: 1536,
    category: "LOGO",
    fileType: "IMAGE",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  },
  {
    id: "2",
    storageProvider: "LOCAL_PLACEHOLDER",
    storageKey: "local/profile.pdf",
    fileName: "profile.pdf",
    publicUrl: "/local/profile.pdf",
    mimeType: "application/pdf",
    fileSize: 2_000_000,
    category: "PDF",
    fileType: "DOCUMENT",
    altTextEn: "Company profile",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  }
];

describe("media picker utilities", () => {
  it("keeps unbacked placeholders unavailable instead of exposing storage keys as URLs", () => {
    expect(resolveMediaUrl({ publicUrl: null, storageKey: "local/logo-placeholder.svg" })).toBe("");
  });

  it("preserves real delivery URLs and versions edited local images", () => {
    expect(
      resolveMediaUrl({
        publicUrl: "http://localhost:4000/uploads/icon.svg?t=1#shape",
        storageKey: "private/key",
        updatedAt: "today"
      })
    ).toBe("/uploads/icon.svg?t=1&v=today#shape");
    expect(
      resolveMediaUrl({
        publicUrl: "https://media.example.test/logo.png",
        storageKey: "private/key"
      })
    ).toBe("https://media.example.test/logo.png");
    expect(
      resolveMediaUrl({
        publicUrl: "/uploads/logo.png",
        storageKey: "local/logo.png",
        updatedAt: "2026-09-13T00:00:00Z"
      })
    ).toBe("/uploads/logo.png?v=2026-09-13T00%3A00%3A00Z");
  });

  it("filters by category and search text", () => {
    expect(filterMediaItems(media, "profile", "PDF")).toHaveLength(1);
    expect(filterMediaItems(media, "profile", "LOGO")).toHaveLength(0);
    expect(filterMediaItems(media, "", "")).toHaveLength(2);
    expect(filterMediaItems(media, "", "", ["PDF"])).toEqual([media[1]]);
  });

  it("formats file sizes", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("2 KB");
    expect(formatFileSize(2_000_000)).toBe("1.9 MB");
  });

  it("maps stable media and usage values to message keys", () => {
    expect(mediaFileTypeLabelKey("IMAGE")).toBe("media.fileType.image");
    expect(mediaCategoryLabelKey("COMPANY_PROFILE")).toBe("media.category.companyProfile");
    expect(mediaUsageTypeLabelKey("Blog post")).toBe("media.usage.blogPost");
    expect(mediaUsageTypeLabelKey("Unknown target")).toBeNull();
  });

  it("returns stable upload validation keys instead of presentation strings", () => {
    expect(
      mediaUploadValidation({ name: "archive.zip", type: "application/zip", size: 100 })
    ).toEqual({ key: "media.upload.validation.unsupported" });
    expect(mediaUploadValidation({ name: "empty.png", type: "image/png", size: 0 })).toEqual({
      key: "media.upload.validation.empty"
    });
    expect(
      mediaUploadValidation({
        name: "large.png",
        type: "image/png",
        size: 25 * 1024 * 1024 + 1
      })
    ).toEqual({
      key: "media.upload.validation.tooLarge",
      values: { limit: 25, type: "IMAGE" }
    });
  });

  it("keeps dimensions technical while allowing a localized unavailable label", () => {
    expect(formatDimensions({ width: 1200, height: 800 }, "غير متاح")).toBe("1200 x 800 px");
    expect(formatDimensions({ width: null, height: null }, "غير متاح")).toBe("غير متاح");
  });
});
