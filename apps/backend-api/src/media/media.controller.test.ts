import "reflect-metadata";

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { MediaController } from "./media.controller.js";

function permissionsFor(method: keyof MediaController) {
  return Reflect.getMetadata(PERMISSIONS_KEY, MediaController.prototype[method]);
}

describe("MediaController permissions", () => {
  it("uses private disk-backed temporary uploads instead of a request memory buffer", () => {
    const source = readFileSync(new URL("./media.controller.ts", import.meta.url), "utf8");

    expect(source).toContain("createMediaUploadStorage");
    expect(source).toContain("MediaUploadCleanupInterceptor");
    expect(source).not.toContain("buffer: Buffer");
  });

  it.each([
    ["list", "media.read"],
    ["options", "media.read"],
    ["folders", "media.read"],
    ["location", "media.read"],
    ["usages", "media.read"],
    ["get", "media.read"]
  ] as const)("protects %s with %s", (method, permission) => {
    expect(permissionsFor(method)).toEqual([permission]);
  });

  it.each([
    ["createFolder", "media.write"],
    ["updateFolder", "media.write"],
    ["deleteFolder", "media.write"],
    ["bulk", "media.write"],
    ["create", "media.write"],
    ["upload", "media.write"],
    ["editImage", "media.write"],
    ["update", "media.write"],
    ["removePermanently", "media.write"],
    ["remove", "media.write"]
  ] as const)("protects %s with %s", (method, permission) => {
    expect(permissionsFor(method)).toEqual([permission]);
  });
});
