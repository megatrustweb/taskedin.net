import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { applyLocalMediaResponseHeaders } from "./local-media-paths.js";
import { registerLocalMediaStaticAssets } from "./local-media-static.js";

describe("registerLocalMediaStaticAssets", () => {
  it("registers retained local media without consulting the active write provider", () => {
    const use = vi.fn();
    const useStaticAssets = vi.fn();
    const uploadRoot = resolve("test-fixtures/uploads");

    registerLocalMediaStaticAssets({ use, useStaticAssets }, uploadRoot);

    expect(use).toHaveBeenCalledBefore(useStaticAssets);
    const next = vi.fn();
    const base = "/uploads/public-design/" + "a".repeat(64);
    const request = { url: base + "/taskedin-logo-320w.webp?v=2" };
    use.mock.calls[0]![0](request, {}, next);
    expect(next).toHaveBeenCalledOnce();
    expect(request.url).toBe(base + ".webp?v=2");

    expect(useStaticAssets).toHaveBeenCalledWith(uploadRoot, {
      prefix: "/uploads/",
      setHeaders: applyLocalMediaResponseHeaders
    });
  });
});
