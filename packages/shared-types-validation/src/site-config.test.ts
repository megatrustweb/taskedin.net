import { describe, expect, it } from "vitest";
import {
  brandSummary,
  formatSiteTitle,
  managedLinkSchema,
  readRobotsPaths,
  siteAddress,
  siteAnalyticsMode,
  siteGtmId,
  siteGa4Id,
  siteRobotsRules,
  siteRobotsText,
  siteSeoSchema
} from "./site-config.ts";

describe("General settings contracts", () => {
  it("keeps fallback metadata plain without formatting markers or target URLs", () => {
    expect(brandSummary("**Tasks** and [reports](https://example.test)\n- __دليل__")).toBe(
      "Tasks and reports دليل"
    );
  });
  it("accepts scoped plain text templates and does not recursively interpolate", () => {
    const parsed = siteSeoSchema.parse({ titlePatternAr: "{brand} • {title}" });
    expect(formatSiteTitle(parsed.titlePatternAr, "عن {brand}", "تاسكد إن")).toBe(
      "تاسكد إن • عن {brand}"
    );
    expect(parsed.titlePatternEn).toBe("");
    for (const bad of ["<h1>{title}</h1>", "{unknown} {title}", "{brand}"])
      expect(siteSeoSchema.safeParse({ titlePatternEn: bad }).success).toBe(false);
    expect(siteSeoSchema.safeParse({ html: "unsafe" }).success).toBe(false);
  });

  it("preserves root exclusion without an Allow override, and supports legacy records", () => {
    const text = siteRobotsText("/\n/تجربة/*\n/تجربة/*\n/api");
    expect(readRobotsPaths(text)).toEqual(["/", "/تجربة/*"]);
    expect(siteRobotsRules(text)).not.toHaveProperty("allow");
    expect(siteRobotsRules("")).toMatchObject({
      allow: "/",
      disallow: [
        "/admin",
        "/api",
        "/preview",
        "/admin-preview",
        "/__sandbox/",
        "/_taskedin/",
        "/system-not-found"
      ]
    });
    expect(siteRobotsText(text)).toBe(text);
  });
  it.each([
    "/..",
    "/./a",
    "/%2E%2E/secret",
    "/foo//bar",
    "/%0A",
    "//host",
    "/bad\nUser-agent: Googlebot",
    "Sitemap: https://site.example",
    "Disallow: https://host.example"
  ])("rejects unsafe robots path %s", (value) => {
    expect(readRobotsPaths(value)).toBeNull();
  });
  it("bounds configuration size and validates provider identifiers", () => {
    expect(readRobotsPaths(Array.from({ length: 65 }, (_, i) => "/" + i).join("\n"))).toBeNull();
    expect(siteAnalyticsMode.safeParse("arbitrary").success).toBe(false);
    expect(siteGtmId.parse(" gtm-abcd1 ")).toBe("GTM-ABCD1");
    expect(siteGa4Id.safeParse("<script>").success).toBe(false);
  });
  it("allows ordinary link queries but forbids embedded credentials, private bases and inactive destinations in active records", () => {
    const link = { type: "OTHER", key: "example", status: "ACTIVE" };
    expect(managedLinkSchema.safeParse(link).success).toBe(false);
    expect(
      managedLinkSchema.safeParse({ ...link, url: "https://site.example/offer?t=1" }).success
    ).toBe(true);
    expect(managedLinkSchema.safeParse({ ...link, url: "https://user@site.example" }).success).toBe(
      false
    );
    expect(siteAddress.safeParse("https://site.example?path=/x").success).toBe(false);
  });
});
