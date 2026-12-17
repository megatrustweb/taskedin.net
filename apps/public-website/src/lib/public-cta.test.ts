import { describe, expect, it } from "vitest";

import { resolvePublicCtaDestination } from "./public-cta";

const context = {
  defaultLanguage: "ar" as const,
  externalLinks: [
    {
      id: "trial-link",
      key: "free_trial",
      openInNewTab: true,
      url: "https://trial.example.test/start",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "arabic-only-link",
      key: "arabic_only",
      url: "https://example.test/ar-only",
      visibleInAr: true,
      visibleInEn: false
    },
    {
      id: "inactive-link",
      isActive: false,
      key: "inactive",
      url: "https://example.test/inactive",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "unsafe-link",
      key: "unsafe",
      url: "javascript:alert(1)",
      visibleInAr: true,
      visibleInEn: true
    }
  ],
  language: "en" as const,
  routeCatalogue: [
    { id: "features", parentId: null, slugAr: "features", slugEn: "features" },
    { id: "reports", parentId: "features", slugAr: "التقارير", slugEn: "reports" }
  ]
};

describe("public CTA destination resolver", () => {
  it.each([
    ["/#demo", "/en#demo"],
    ["/?from=hero", "/en?from=hero"],
    ["/en#demo", "/en#demo"],
    ["/ar?from=hero", "/ar?from=hero"]
  ])("preserves a single Home language prefix for %s", (link, expected) => {
    expect(resolvePublicCtaDestination({ ...context, link })?.href).toBe(expected);
  });

  it("uses the current route for legacy CTA slugs without a prefetch redirect", () => {
    const link = "/features/reports?from=hero#demo";
    expect(resolvePublicCtaDestination({ ...context, language: "ar", link })?.href).toBe(
      "/features/التقارير?from=hero#demo"
    );
    expect(resolvePublicCtaDestination({ ...context, link })?.href).toBe("/en" + link);
    expect(
      resolvePublicCtaDestination({ ...context, language: "ar", link: "/en" + link })?.href
    ).toBe("/en" + link);
  });

  it("resolves Page IDs, localized internal paths, and same-page anchors", () => {
    expect(resolvePublicCtaDestination({ ...context, pageId: "reports" })).toEqual({
      href: "/en/features/reports",
      kind: "internal",
      newTab: false
    });
    expect(
      resolvePublicCtaDestination({ ...context, link: "/pricing?cycle=annual#plans" })
    ).toEqual({
      href: "/en/pricing?cycle=annual#plans",
      kind: "internal",
      newTab: false
    });
    expect(resolvePublicCtaDestination({ ...context, link: "#plans" })).toEqual({
      href: "#plans",
      kind: "internal",
      newTab: false
    });
  });

  it("honors either default language without duplicating locale prefixes", () => {
    expect(
      resolvePublicCtaDestination({
        ...context,
        defaultLanguage: "en",
        language: "en",
        link: "/pricing"
      })
    ).toMatchObject({ href: "/pricing" });
    expect(
      resolvePublicCtaDestination({
        ...context,
        defaultLanguage: "en",
        language: "ar",
        link: "/pricing"
      })
    ).toMatchObject({ href: "/ar/pricing" });
    expect(resolvePublicCtaDestination({ ...context, link: "/en/pricing" })).toMatchObject({
      href: "/en/pricing"
    });
  });

  it("resolves only locale-visible, safe managed External Links", () => {
    expect(resolvePublicCtaDestination({ ...context, externalLinkKey: "free_trial" })).toEqual({
      externalLinkKey: "free_trial",
      href: "https://trial.example.test/start",
      kind: "external",
      newTab: true
    });
    expect(resolvePublicCtaDestination({ ...context, externalLinkKey: "inactive" })).toBeNull();
    expect(resolvePublicCtaDestination({ ...context, externalLinkKey: "arabic_only" })).toBeNull();
    expect(resolvePublicCtaDestination({ ...context, externalLinkKey: "unsafe" })).toBeNull();
  });

  it("keeps safe legacy precedence while rejecting unsafe legacy values", () => {
    expect(
      resolvePublicCtaDestination({
        ...context,
        externalLinkKey: "free_trial",
        link: "/contact"
      })
    ).toMatchObject({ href: "/en/contact", kind: "internal", newTab: false });
    expect(
      resolvePublicCtaDestination({
        ...context,
        externalLinkKey: "free_trial",
        link: "javascript:alert(1)"
      })
    ).toMatchObject({ href: "https://trial.example.test/start", externalLinkKey: "free_trial" });
    expect(
      resolvePublicCtaDestination({
        ...context,
        legacyNewTab: true,
        link: "https://legacy.example.test/start"
      })
    ).toEqual({
      href: "https://legacy.example.test/start",
      kind: "external",
      newTab: true
    });
    expect(resolvePublicCtaDestination({ ...context, link: "javascript:alert(1)" })).toBeNull();
  });

  it("fails closed for unreachable Page IDs and falls back only to another safe legacy field", () => {
    expect(resolvePublicCtaDestination({ ...context, pageId: "missing" })).toBeNull();
    expect(
      resolvePublicCtaDestination({ ...context, link: "/contact", pageId: "missing" })
    ).toMatchObject({ href: "/en/contact" });
  });
});
