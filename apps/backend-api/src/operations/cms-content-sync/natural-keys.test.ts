import { describe, expect, it } from "vitest";

import { buildNaturalKeyIndex } from "./natural-keys.js";

const snapshot = () => ({
  widgetDefinitions: [{ id: "w1", key: "hero" }],
  blockDefinitions: [
    { id: "b1", key: "home.hero.v1" },
    { id: "excluded-block", key: "home.cards_grid.featuresWheelV3" }
  ],
  templates: [
    { id: "t1", key: "home" },
    { id: "excluded-template", key: "test_new" }
  ],
  templateSections: [{ id: "ts1", templateId: "t1", ordering: 0 }],
  pages: [
    { id: "p1", purpose: "HOME", slugEn: "home", parentId: null },
    { id: "p2", purpose: "GENERIC", slugEn: "child", parentId: "p1" },
    { id: "excluded-page", purpose: "GENERIC", slugEn: "test", parentId: null }
  ],
  pageWidgets: [
    { id: "pw1", pageId: "p2", ordering: 2 },
    { id: "excluded-widget", pageId: "excluded-page", ordering: 0 }
  ],
  popupCampaigns: [{ id: "popup-1" }],
  mediaFiles: [{ id: "m1", storageKey: "brand/logo.svg" }],
  externalLinks: [{ id: "e1", key: "free-trial" }],
  faqCategories: [{ id: "fc1", key: "general" }],
  faqItems: [
    {
      id: "f1",
      categoryId: "fc1",
      ordering: 3,
      questionEn: "How?",
      questionAr: "كيف؟"
    }
  ],
  onboardingCategories: [{ id: "oc1", key: "getting-started" }],
  onboardingVideos: [
    { id: "ov1", categoryId: "oc1", ordering: 1, titleEn: "Start", titleAr: "ابدأ" }
  ],
  features: [{ id: "feature1", pageId: "p2" }],
  blogCategories: [{ id: "bc1", slugEn: "news", slugAr: "أخبار" }],
  blogTags: [{ id: "bt1", slugEn: "product", slugAr: "المنتج" }],
  featureCategories: [{ id: "fcat1", slugEn: "work", slugAr: "العمل" }],
  blogPosts: [
    { id: "blog1", pageId: "p2", slugEn: "hello", slugAr: "مرحبا" },
    { id: "blog2", pageId: null, slugEn: "standalone", slugAr: "مستقل" }
  ],
  pricingPlans: [{ id: "plan1", key: "business" }],
  pricingModules: [{ id: "module1", ordering: 4, nameEn: "Automation", nameAr: "الأتمتة" }],
  pricingRows: [{ id: "row1", ordering: 5, labelEn: "Users", labelAr: "المستخدمون" }]
});

describe("CMS content natural keys", () => {
  it("builds every stable natural key and complete Page ancestry", () => {
    const index = buildNaturalKeyIndex(snapshot());

    expect(index.bySourceId.get("w1")).toBe("widget:hero");
    expect(index.bySourceId.get("b1")).toBe("block:home.hero.v1");
    expect(index.bySourceId.get("t1")).toBe("template:home");
    expect(index.bySourceId.get("ts1")).toBe("template-section:home:0");
    expect(index.bySourceId.get("p2")).toBe("page:GENERIC:home/child");
    expect(index.bySourceId.get("pw1")).toBe("page-widget:page:GENERIC:home/child:2");
    expect(index.bySourceId.get("popup-1")).toBe("popup:popup-1");
    expect(index.bySourceId.get("m1")).toBe("media:brand/logo.svg");
    expect(index.bySourceId.get("e1")).toBe("external-link:free-trial");
    expect(index.bySourceId.get("fc1")).toBe("faq-category:general");
    expect(index.bySourceId.get("oc1")).toBe("onboarding-category:getting-started");
    expect(index.bySourceId.get("feature1")).toBe("feature:page:GENERIC:home/child");
    expect(index.bySourceId.get("bc1")).toBe("blog-category:news:أخبار");
    expect(index.bySourceId.get("bt1")).toBe("blog-tag:product:المنتج");
    expect(index.bySourceId.get("fcat1")).toBe("feature-category:work:العمل");
    expect(index.bySourceId.get("blog1")).toBe("blog:page:page:GENERIC:home/child");
    expect(index.bySourceId.get("blog2")).toBe("blog:slug:standalone:مستقل");
    expect(index.bySourceId.get("plan1")).toBe("pricing-plan:business");
    expect(index.bySourceId.get("f1")).toMatch(/^faq-item:general:3:[a-f0-9]{64}$/u);
    expect(index.bySourceId.get("ov1")).toMatch(
      /^onboarding-video:getting-started:1:[a-f0-9]{64}$/u
    );
    expect(index.bySourceId.get("module1")).toMatch(/^pricing-module:4:[a-f0-9]{64}$/u);
    expect(index.bySourceId.get("row1")).toMatch(/^pricing-row:5:[a-f0-9]{64}$/u);
  });

  it("centralizes the exact deployment exclusions", () => {
    const index = buildNaturalKeyIndex(snapshot());
    expect(index.excludedSourceIds).toEqual(
      new Set(["excluded-block", "excluded-template", "excluded-page", "excluded-widget"])
    );
  });

  it("rejects duplicate natural keys", () => {
    const value = snapshot();
    value.mediaFiles.push({ id: "m2", storageKey: "brand/logo.svg" });
    expect(() => buildNaturalKeyIndex(value)).toThrow(/ambiguous natural key/iu);
  });

  it("rejects cyclic and missing Page ancestry", () => {
    const cyclic = snapshot();
    cyclic.pages[0]!.parentId = "p2";
    expect(() => buildNaturalKeyIndex(cyclic)).toThrow(/cyclic Page ancestry/iu);

    const missing = snapshot();
    missing.pages[1]!.parentId = "does-not-exist";
    expect(() => buildNaturalKeyIndex(missing)).toThrow(/missing Page parent/iu);
  });
});
