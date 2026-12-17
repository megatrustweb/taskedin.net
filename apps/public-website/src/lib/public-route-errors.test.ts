import { describe, expect, it, vi } from "vitest";
import { PublicApiError } from "./api-client";
import { shouldShowLocalApiSetupFallback } from "./public-route-errors";

describe("public route error handling", () => {
  it("limits the local API setup fallback to the root route", () => {
    expect(shouldShowLocalApiSetupFallback(new Error("fetch failed"), "/")).toBe(true);
    expect(
      shouldShowLocalApiSetupFallback(new PublicApiError("missing", 404, "Not Found"), "/")
    ).toBe(true);
    expect(shouldShowLocalApiSetupFallback(new Error("fetch failed"), "/missing-page")).toBe(false);
    expect(
      shouldShowLocalApiSetupFallback(
        new PublicApiError("missing", 404, "Not Found"),
        "/__phase5b_missing_route__"
      )
    ).toBe(false);
  });

  it("does not show the local setup fallback in production", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(shouldShowLocalApiSetupFallback(new Error("fetch failed"), "/")).toBe(false);

    vi.unstubAllEnvs();
  });
});
