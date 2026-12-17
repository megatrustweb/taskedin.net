import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  applyLocalMediaResponseHeaders,
  LOCAL_MEDIA_PUBLIC_PREFIX,
  resolveLocalMediaFilePath,
  resolveLocalMediaPaths,
  toLocalMediaPublicUrl,
  toLocalMediaStorageKey
} from "./local-media-paths.js";

describe("local media paths", () => {
  const repositoryRoot = resolve("test-fixtures/taskedin-cms");

  it("resolves a relative upload directory from the explicit repository root, independent of cwd", () => {
    expect(
      resolveLocalMediaPaths({
        repositoryRoot,
        configuredUploadDirectory: "var/local-media"
      })
    ).toEqual({
      publicPrefix: "/uploads/",
      uploadRoot: join(repositoryRoot, "var/local-media")
    });
  });

  it("uses the repository uploads default when no environment override is configured", () => {
    expect(resolveLocalMediaPaths({ repositoryRoot })).toEqual({
      publicPrefix: LOCAL_MEDIA_PUBLIC_PREFIX,
      uploadRoot: join(repositoryRoot, "uploads")
    });
  });

  it("normalizes safe nested relative paths for public URLs and storage keys", () => {
    expect(toLocalMediaPublicUrl("public-design\\abc.png")).toBe("/uploads/public-design/abc.png");
    expect(toLocalMediaStorageKey("public-design\\abc.png")).toBe("local/public-design/abc.png");
  });

  it.each(["../secret.png", "/absolute.png", "public-design/../../secret.png", ""])(
    "rejects unsafe relative media path %s",
    (relativePath) => {
      expect(() => toLocalMediaPublicUrl(relativePath)).toThrow(/relative media path/i);
      expect(() => toLocalMediaStorageKey(relativePath)).toThrow(/relative media path/i);
    }
  );

  it("resolves canonical and legacy local storage keys inside the configured upload root", () => {
    expect(
      resolveLocalMediaFilePath("folder/file.png", {
        repositoryRoot,
        configuredUploadDirectory: "var/uploads"
      })
    ).toBe(join(repositoryRoot, "var/uploads", "folder/file.png"));
    expect(
      resolveLocalMediaFilePath("local/folder/file.png", {
        repositoryRoot,
        configuredUploadDirectory: "var/uploads"
      })
    ).toBe(join(repositoryRoot, "var/uploads", "folder/file.png"));
    expect(resolveLocalMediaFilePath("s3/folder/file.png")).toBeNull();
    expect(() => resolveLocalMediaFilePath("local/../secret.png")).toThrow(
      /safe relative media path/i
    );
    expect(() => resolveLocalMediaFilePath("../secret.png")).toThrow(/safe relative media path/i);
  });
});

describe("applyLocalMediaResponseHeaders", () => {
  it("allows cross-origin image loading with nosniff and immutable caching for checksum files", () => {
    const headers = new Map<string, string>();
    const response = {
      setHeader: (name: string, value: string) => headers.set(name, value)
    };

    applyLocalMediaResponseHeaders(
      response,
      "C:/repo/uploads/public-design/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png"
    );

    expect(Object.fromEntries(headers)).toEqual({
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Content-Type-Options": "nosniff"
    });
  });

  it("does not mark mutable local uploads immutable", () => {
    const headers = new Map<string, string>();

    applyLocalMediaResponseHeaders(
      { setHeader: (name: string, value: string) => headers.set(name, value) },
      "C:/repo/uploads/random-upload.png"
    );

    expect(headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(headers.get("Cross-Origin-Resource-Policy")).toBe("cross-origin");
  });
});
