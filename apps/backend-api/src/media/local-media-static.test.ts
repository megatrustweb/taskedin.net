import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { applyLocalMediaResponseHeaders } from "./local-media-paths.js";
import { registerLocalMediaStaticAssets } from "./local-media-static.js";

describe("registerLocalMediaStaticAssets", () => {
  it("registers retained local media without consulting the active write provider", () => {
    const useStaticAssets = vi.fn();
    const uploadRoot = resolve("test-fixtures/uploads");

    registerLocalMediaStaticAssets({ useStaticAssets }, uploadRoot);

    expect(useStaticAssets).toHaveBeenCalledWith(uploadRoot, {
      prefix: "/uploads/",
      setHeaders: applyLocalMediaResponseHeaders
    });
  });
});
