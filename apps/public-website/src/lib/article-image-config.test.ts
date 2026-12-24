import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config.mjs";

afterEach(() => vi.unstubAllEnvs());

describe("article image optimization", () => {
  it("uses the configured bucket prefix for direct local reads", async () => {
    vi.stubEnv("API_PROXY_TARGET", "http://localhost:4100");
    vi.stubEnv("MEDIA_PROXY_TARGET", "http://localhost:9000/local-bucket");
    expect(await nextConfig.rewrites?.()).toContainEqual({
      source: "/uploads/:path*",
      destination: "http://localhost:9000/local-bucket/:path*"
    });
  });

  it("can read uploads from the existing API when running behind a gateway", async () => {
    vi.stubEnv("API_PROXY_TARGET", "http://api:4000");
    vi.stubEnv("MEDIA_PROXY_TARGET", undefined);
    expect(await nextConfig.rewrites?.()).toContainEqual({
      source: "/uploads/:path*",
      destination: "http://api:4000/uploads/:path*"
    });
    vi.stubEnv("API_PROXY_TARGET", undefined);
    expect(await nextConfig.rewrites?.()).toEqual([]);
  });

  it("keeps optimization local and bounded, including the existing brand image", () => {
    expect(nextConfig.images?.localPatterns).toEqual([
      { pathname: "/brand/taskedin-favicon.png", search: "" },
      { pathname: "/uploads/public-design/*", search: "" },
      { pathname: "/uploads/public-design/*/*", search: "" },
      { pathname: expect.stringMatching(/^\/uploads\/media\/.*\/v-/u), search: "" }
    ]);
    expect(nextConfig.images?.maximumRedirects).toBe(0);
    expect(nextConfig.images?.maximumResponseBody).toBe(25 * 1024 * 1024);
    expect(nextConfig.images?.maximumDiskCacheSize).toBeLessThanOrEqual(48 * 1024 * 1024);
  });
});
