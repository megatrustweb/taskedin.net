import { describe, expect, it } from "vitest";
import { publicWarmupManifestSchema, isCanonicalPublicContentPath } from "./public-warmup.ts";
describe("public read-only warmup contract", () => {
  it.each(["/", "/en", "/ar/المميزات", "/en/features/project-task-management"])(
    "accepts a canonical content path %s",
    (path) => {
      expect(isCanonicalPublicContentPath(path)).toBe(true);
    }
  );
  it.each([
    "//host.test",
    "/api/v1/auth/session",
    "/app-download/x",
    "/admin-preview",
    "/x?q=private",
    "/../secret",
    "/x%2fprivate",
    "/en/x#hash",
    "/x/",
    "/x//y"
  ])("rejects non-content target %s", (path) => {
    expect(isCanonicalPublicContentPath(path)).toBe(false);
  });
  it("validates priority, unique purpose/locale pairs, paths, and strict fields", () => {
    const item = { path: "/", purpose: "HOME", language: "ar", priority: 1 };
    const good = { version: 1, generatedAt: "2026-10-18T06:00:00.000Z", routes: [item] };
    expect(publicWarmupManifestSchema.safeParse(good).success).toBe(true);
    for (const value of [
      { ...good, content: "private" },
      { ...good, routes: [item, item] },
      { ...good, routes: [{ ...item, priority: 2 }] },
      { ...good, routes: Array(13).fill(item) }
    ]) {
      expect(publicWarmupManifestSchema.safeParse(value).success).toBe(false);
    }
  });
});
