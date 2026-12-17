import { describe, expect, it } from "vitest";
import {
  decodeCmsPathname,
  safeRedirectStatus,
  secondaryLanguageFallbackPath,
  shouldProbeCmsRoute
} from "./public-route-proxy";

describe("public route proxy helpers", () => {
  it("decodes internationalized request paths before probing the CMS API", () => {
    expect(decodeCmsPathname("/%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1")).toBe("/اختبار");
    expect(decodeCmsPathname("/broken%ZZpath")).toBe("/broken%ZZpath");
  });

  it("probes public CMS page routes only", () => {
    expect(shouldProbeCmsRoute("/missing-page", "GET")).toBe(true);
    expect(shouldProbeCmsRoute("/en/features/missing-child", "HEAD")).toBe(true);
    expect(shouldProbeCmsRoute("/robots.txt", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/sitemap.xml", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/manifest.webmanifest", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/_next/static/app.js", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/_taskedin/styles/home.hash.css", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/admin-preview", "GET")).toBe(false);
    expect(
      shouldProbeCmsRoute("/__sandbox/custom-code/11111111-1111-4111-8111-111111111111", "GET")
    ).toBe(false);
    expect(shouldProbeCmsRoute("/__sandbox/custom-code/id", "HEAD")).toBe(false);
    expect(shouldProbeCmsRoute("/system-not-found", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/app-download/section-id", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/app-download/section-id/options", "HEAD")).toBe(false);
    expect(shouldProbeCmsRoute("/api/health", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/uploads/public-design/example.png", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/brand/taskedin-favicon.png", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/backgrounds/taskedin-solution-blur-orb.svg", "GET")).toBe(false);
    expect(shouldProbeCmsRoute("/missing-page", "POST")).toBe(false);
  });

  it("allows only redirect-safe HTTP status codes", () => {
    expect(safeRedirectStatus(301)).toBe(301);
    expect(safeRedirectStatus(302)).toBe(302);
    expect(safeRedirectStatus(308)).toBe(308);
    expect(safeRedirectStatus(200)).toBe(307);
    expect(safeRedirectStatus(undefined)).toBe(307);
  });

  it("builds only canonical secondary-language fallback routes", () => {
    expect(secondaryLanguageFallbackPath("/test", "ar")).toBe("/en/test");
    expect(secondaryLanguageFallbackPath("/pricing/details", "en")).toBe("/ar/pricing/details");
    expect(secondaryLanguageFallbackPath("/en/test", "ar")).toBeNull();
    expect(secondaryLanguageFallbackPath("/", "ar")).toBeNull();
  });
});
