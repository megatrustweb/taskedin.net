import { describe, expect, it } from "vitest";

import type { CmsPage } from "../../lib/types";
import {
  configuredPublicSiteUrl,
  protectedBlockPreviewHref,
  protectedPagePreviewHref,
  protectedTemplatePreviewHref,
  publishedPageHref
} from "./preview-links";

function page(overrides: Partial<CmsPage> = {}): CmsPage {
  return {
    id: "page-1",
    titleAr: "الرئيسية",
    titleEn: "Home",
    slugAr: "الرئيسية",
    slugEn: "home",
    purpose: "STANDARD",
    sourceTemplateId: "template-1",
    status: "PUBLISHED",
    indexable: true,
    ordering: 0,
    createdAt: "2026-08-28T08:00:00.000Z",
    updatedAt: "2026-08-28T08:00:00.000Z",
    ...overrides
  };
}

describe("Page Builder preview links", () => {
  it("builds protected Admin preview routes", () => {
    expect(protectedPagePreviewHref("page-1")).toBe("/pages/page-1/preview");
    expect(protectedTemplatePreviewHref("template-1")).toBe("/pages/templates/template-1/preview");
    expect(protectedBlockPreviewHref("block-1")).toBe("/pages/blocks/block-1/preview");
  });

  it("builds the default-language public path only for published Pages", () => {
    const publishedRoot = page();
    const publishedChild = page({
      id: "page-child",
      slugEn: "time-tracking",
      parent: page({ id: "parent-1", slugAr: "المميزات", slugEn: "features" })
    });

    expect(decodeURI(publishedPageHref(publishedRoot, "https://taskedin.test", "ar") ?? "")).toBe(
      "https://taskedin.test/الرئيسية"
    );
    expect(publishedPageHref(publishedChild, "https://taskedin.test", "en")).toBe(
      "https://taskedin.test/features/time-tracking"
    );
    expect(
      publishedPageHref({ ...publishedRoot, status: "DRAFT" }, "https://taskedin.test", "ar")
    ).toBeNull();
    expect(publishedPageHref(publishedRoot, "not a URL", "ar")).toBeNull();
  });

  it("omits public links for missing configuration and unreachable Pages", () => {
    const publishedRoot = page();
    const draftParent = page({ id: "parent-draft", slugEn: "features", status: "DRAFT" });

    expect(configuredPublicSiteUrl()).toBeNull();
    expect(configuredPublicSiteUrl("not a URL")).toBeNull();
    expect(configuredPublicSiteUrl("https://taskedin.test")).toBe("https://taskedin.test/");
    expect(publishedPageHref(publishedRoot, null, "en")).toBeNull();
    expect(
      publishedPageHref(page({ purpose: "NOT_FOUND" }), "https://taskedin.test", "en")
    ).toBeNull();
    expect(
      publishedPageHref(
        page({ id: "child", parent: draftParent, parentId: draftParent.id }),
        "https://taskedin.test",
        "en"
      )
    ).toBeNull();
  });

  it("builds a reachable ancestor path from the complete Page route catalogue", () => {
    const parent = page({ id: "parent", slugEn: "features" });
    const child = page({ id: "child", parent: undefined, parentId: parent.id, slugEn: "reports" });

    expect(publishedPageHref(child, "https://taskedin.test", "en", [parent, child])).toBe(
      "https://taskedin.test/features/reports"
    );
  });
});
