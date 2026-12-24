import { describe, expect, it } from "vitest";

import type { PublicPage, PublicPageWidget } from "./types";
import { resolvePublicCollectionRequirements } from "./public-collection-requirements";

type PagePurpose = NonNullable<PublicPage["purpose"]>;

function widget(
  key: string,
  presentation?: { preset: string; widgetKey: string },
  status: PublicPageWidget["status"] = "ACTIVE"
): PublicPageWidget {
  return {
    config: presentation ? { presentation } : {},
    contentAr: {},
    contentEn: {},
    id: `${key}-${presentation?.preset ?? "legacy"}`,
    ordering: 0,
    status,
    widgetDefinition: {
      id: `definition-${key}`,
      key,
      nameAr: "قسم",
      nameEn: "Section"
    }
  };
}

function page(purpose: PagePurpose, widgets: PublicPageWidget[]): PublicPage {
  return {
    id: `page-${purpose.toLowerCase()}`,
    purpose,
    slugAr: "page",
    slugEn: "page",
    titleAr: "صفحة",
    titleEn: "Page",
    widgets
  };
}

function requirements(purpose: PagePurpose, widgets: PublicPageWidget[]) {
  return [...resolvePublicCollectionRequirements(page(purpose, widgets), "en")];
}

describe("resolvePublicCollectionRequirements", () => {
  it.each(["featuresWheelV2", "showcaseSlider", "aboutCapabilities"])(
    "loads features for linked cards in %s",
    (preset) => {
      const source = widget("cards_grid", { widgetKey: "cards_grid", preset });
      expect(requirements("HOME", [source])).toEqual([]);
      expect(
        requirements("HOME", [
          {
            ...source,
            contentEn: {
              cards_grid: [
                { id: "category", featureCategoryId: "11111111-1111-4111-8111-111111111111" }
              ]
            }
          }
        ])
      ).toEqual(["features"]);
      expect(
        requirements("HOME", [
          {
            ...source,
            contentEn: {
              cards_grid: [{ id: "linked", featurePageId: "11111111-1111-4111-8111-111111111111" }]
            }
          }
        ])
      ).toEqual(["features"]);
    }
  );

  it.each([
    [
      "Features index",
      "FEATURES_INDEX",
      widget("feature_listing", {
        preset: "featuresIndexGrid",
        widgetKey: "feature_listing"
      }),
      ["features"]
    ],
    [
      "Feature detail hero without related cards",
      "FEATURE_DETAIL",
      widget("feature_detail_hero", {
        preset: "featureDetailHero",
        widgetKey: "feature_detail_hero"
      }),
      ["features"]
    ],
    [
      "Feature detail related cards",
      "FEATURE_DETAIL",
      widget("feature_listing", {
        preset: "featureDetailRelated",
        widgetKey: "feature_listing"
      }),
      ["features"]
    ],
    [
      "Blogs featured",
      "BLOG_INDEX",
      widget("blog_listing", { preset: "blogsFeatured", widgetKey: "blog_listing" }),
      ["blog"]
    ],
    [
      "Blogs index",
      "BLOG_INDEX",
      widget("blog_listing", { preset: "blogsIndex", widgetKey: "blog_listing" }),
      ["blog"]
    ],
    [
      "FAQ directory",
      "FAQ",
      widget("faq_accordion", { preset: "faqsDirectory", widgetKey: "faq_accordion" }),
      ["faqs"]
    ],
    [
      "Onboarding library",
      "ONBOARDING",
      widget("onboarding_videos", {
        preset: "onboardingLibrary",
        widgetKey: "onboarding_videos"
      }),
      ["onboarding"]
    ],
    [
      "Contact form",
      "CONTACT",
      widget("service_request_form", {
        preset: "contactServiceRequest",
        widgetKey: "service_request_form"
      }),
      ["requestTypes"]
    ]
  ] as const)("maps the %s presentation to its collection", (_label, purpose, source, expected) => {
    expect(requirements(purpose, [source])).toEqual(expected);
  });

  it("keeps Blog Post JSON-LD data even when its content widget is collection-free", () => {
    expect(requirements("BLOG_POST", [widget("blog_post_content")])).toEqual(["blog"]);
  });

  it("combines Pricing plans and FAQ data without unrelated collections", () => {
    expect(
      requirements("PRICING", [
        widget("pricing_plans", { preset: "pricingPlans", widgetKey: "pricing_plans" }),
        widget("faq_accordion", { preset: "pricingFaq", widgetKey: "faq_accordion" })
      ])
    ).toEqual(["pricing", "faqs"]);
  });

  it("deduplicates a mixed Home composition in first-required order", () => {
    expect(
      requirements("HOME", [
        widget("feature_listing", {
          preset: "useCasesSlider",
          widgetKey: "feature_listing"
        }),
        widget("pricing_teaser", { preset: "default", widgetKey: "pricing_teaser" }),
        widget("feature_listing", {
          preset: "capabilityColumns",
          widgetKey: "feature_listing"
        }),
        widget("faq_accordion", { preset: "default", widgetKey: "faq_accordion" }),
        widget("blog_listing", { preset: "default", widgetKey: "blog_listing" })
      ])
    ).toEqual(["features", "pricing", "faqs", "blog"]);
  });

  it("ignores hidden and draft collection widgets on guest routes", () => {
    expect(
      requirements("STANDARD", [
        widget("feature_listing", undefined, "DRAFT"),
        widget("faq_accordion", undefined, "ARCHIVED"),
        widget("rich_text")
      ])
    ).toEqual([]);
  });

  it("uses conservative key requirements for legacy presentations", () => {
    expect(
      requirements("STANDARD", [
        widget("feature_listing"),
        widget("pricing_plans"),
        widget("faq_accordion"),
        widget("blog_listing", { preset: "retiredBlogPreset", widgetKey: "blog_listing" }),
        widget("onboarding_videos"),
        widget("service_request_form")
      ])
    ).toEqual(["features", "pricing", "faqs", "blog", "onboarding", "requestTypes"]);
  });

  it("does not request data for collection-free or unknown widgets", () => {
    expect(requirements("ABOUT", [widget("rich_text"), widget("retired_widget")])).toEqual([]);
  });
});
