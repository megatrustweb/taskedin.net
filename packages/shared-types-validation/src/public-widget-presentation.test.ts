import { describe, expect, it } from "vitest";

type Schema = {
  safeParse(input: unknown): {
    success: boolean;
    data?: Record<string, unknown>;
    error?: unknown;
  };
};
type WidgetConfigResolution = {
  data: Record<string, unknown>;
  issues: Array<{ path: PropertyKey[]; message: string }>;
};

const publicContracts = (await import("./index.ts")) as unknown as {
  publicPresentationWidgetKeySchema?: Schema;
  isPublicPresentationWidgetKey?: (value: string) => boolean;
  publicWidgetPresentationSchema?: Schema;
  publicWidgetConfigSchema?: Schema;
  resolvePublicWidgetConfig?: (widgetKey: string, input: unknown) => WidgetConfigResolution;
};

function requiredExport<T>(value: T | undefined, name: string): T {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as T;
}

const approvedPresets = [
  ["hero", "default"],
  ["hero", "homeHeroV2"],
  ["inner_hero", "default"],
  ["inner_hero", "aboutHero"],
  ["inner_hero", "pricingHero"],
  ["inner_hero", "blogsIndexHero"],
  ["inner_hero", "contactHero"],
  ["inner_hero", "policyHero"],
  ["feature_detail_hero", "featureDetailHero"],
  ["problem_solved", "featureDetailProblem"],
  ["rich_text", "default"],
  ["rich_text", "aboutStory"],
  ["policy_rich_text", "default"],
  ["policy_rich_text", "policyDocument"],
  ["cards_grid", "default"],
  ["cards_grid", "showcaseSlider"],
  ["cards_grid", "featuresWheelV2"],
  ["cards_grid", "solutionTabs"],
  ["cards_grid", "testimonialCarousel"],
  ["cards_grid", "aboutReasons"],
  ["cards_grid", "aboutPrinciples"],
  ["cards_grid", "aboutCapabilities"],
  ["cards_grid", "aboutResults"],
  ["cards_grid", "contactHelpPaths"],
  ["cards_grid", "policyRelated"],
  ["how_it_works", "default"],
  ["how_it_works", "aboutOriginTimeline"],
  ["how_it_works", "pricingExplainer"],
  ["how_it_works", "featureDetailProcess"],
  ["benefits", "default"],
  ["benefits", "mediaSplit"],
  ["benefits", "editorialFeature"],
  ["benefits", "featureDetailBenefits"],
  ["media_gallery", "default"],
  ["media_gallery", "featureDetailMedia"],
  ["feature_listing", "default"],
  ["feature_listing", "capabilityColumns"],
  ["feature_listing", "useCasesSlider"],
  ["feature_listing", "featureDetailRelated"],
  ["app_store_links", "default"],
  ["app_store_links", "mobileShowcase"],
  ["app_store_links", "storeDownload"],
  ["pricing_teaser", "default"],
  ["pricing_plans", "default"],
  ["pricing_plans", "pricingPlans"],
  ["comparison_table", "default"],
  ["comparison_table", "pricingComparison"],
  ["logo_grid", "default"],
  ["logo_grid", "aboutBrands"],
  ["logo_grid", "integrationsOrbit"],
  ["blog_listing", "default"],
  ["blog_listing", "blogsFeatured"],
  ["blog_listing", "blogsIndex"],
  ["blog_listing", "blogsRelated"],
  ["company_profile_download", "default"],
  ["contact_info", "default"],
  ["contact_info", "contactDetails"],
  ["service_request_form", "default"],
  ["service_request_form", "contactServiceRequest"],
  ["faq_accordion", "default"],
  ["faq_accordion", "pricingFaq"],
  ["cta_banner", "default"],
  ["cta_banner", "aboutCta"],
  ["cta_banner", "pricingCta"],
  ["cta_banner", "blogsIndexCta"],
  ["cta_banner", "policyCta"],
  ["cta_banner", "featureDetailCta"]
] as const;

describe("publicWidgetPresentationSchema", () => {
  it("identifies presentation-supported widget keys at runtime", () => {
    const schema = requiredExport(
      publicContracts.publicPresentationWidgetKeySchema,
      "publicPresentationWidgetKeySchema"
    );
    const isSupported = requiredExport(
      publicContracts.isPublicPresentationWidgetKey,
      "isPublicPresentationWidgetKey"
    );

    expect(schema.safeParse("hero").success).toBe(true);
    expect(schema.safeParse("inner_hero").success).toBe(true);
    expect(schema.safeParse("feature_detail_hero").success).toBe(true);
    expect(schema.safeParse("problem_solved").success).toBe(true);
    expect(schema.safeParse("pricing_plans").success).toBe(true);
    expect(schema.safeParse("comparison_table").success).toBe(true);
    expect(isSupported("cards_grid")).toBe(true);
    expect(isSupported("runtime_custom_widget")).toBe(false);
  });

  it.each(approvedPresets)("accepts the %s / %s presentation preset", (widgetKey, preset) => {
    const schema = requiredExport(
      publicContracts.publicWidgetPresentationSchema,
      "publicWidgetPresentationSchema"
    );

    expect(schema.safeParse({ widgetKey, preset }).success).toBe(true);
  });

  it("rejects the retired Features Wheel V3 presentation", () => {
    const schema = requiredExport(
      publicContracts.publicWidgetPresentationSchema,
      "publicWidgetPresentationSchema"
    );

    expect(schema.safeParse({ widgetKey: "cards_grid", preset: "featuresWheelV3" }).success).toBe(
      false
    );
  });

  it("accepts only bounded allowlisted presentation behavior", () => {
    const schema = requiredExport(
      publicContracts.publicWidgetPresentationSchema,
      "publicWidgetPresentationSchema"
    );
    const presentation = {
      widgetKey: "hero",
      preset: "homeHeroV2",
      layout: "split",
      background: "gradientGlow",
      alignment: "start",
      mediaPosition: "end",
      density: "comfortable",
      windowBehavior: {
        compact: {
          layout: "stack",
          alignment: "center",
          mediaPosition: "bottom",
          density: "compact"
        },
        extraLarge: { density: "spacious" }
      },
      motion: "reveal",
      intensity: 75,
      languageVisibility: { ar: true, en: false }
    };

    expect(schema.safeParse(presentation).success).toBe(true);
    expect(schema.safeParse({ ...presentation, layout: "masonry" }).success).toBe(false);
    expect(schema.safeParse({ ...presentation, intensity: 101 }).success).toBe(false);
    expect(
      schema.safeParse({ ...presentation, windowBehavior: { phone: { layout: "stack" } } }).success
    ).toBe(false);
    expect(schema.safeParse({ ...presentation, rawCss: ".hero { display: none; }" }).success).toBe(
      false
    );
  });

  it("rejects unknown presets and widget keys", () => {
    const schema = requiredExport(
      publicContracts.publicWidgetPresentationSchema,
      "publicWidgetPresentationSchema"
    );

    expect(schema.safeParse({ widgetKey: "hero", preset: "cinematic" }).success).toBe(false);
    expect(schema.safeParse({ widgetKey: "inner_hero", preset: "cinematic" }).success).toBe(false);
    expect(schema.safeParse({ widgetKey: "inner_hero", preset: "faqsHero" }).success).toBe(false);
    expect(
      schema.safeParse({ widgetKey: "feature_listing", preset: "featureSlider" }).success
    ).toBe(false);
  });
});

describe("publicWidgetConfigSchema", () => {
  it("preserves existing and legacy config fields beside optional strict presentation", () => {
    const schema = requiredExport(
      publicContracts.publicWidgetConfigSchema,
      "publicWidgetConfigSchema"
    );

    const withoutPresentation = schema.safeParse({ columns: 4, legacyFlag: "keep" });
    const withPresentation = schema.safeParse({
      columns: 4,
      legacyFlag: "keep",
      presentation: { widgetKey: "cards_grid", preset: "solutionTabs" }
    });

    expect(withoutPresentation).toMatchObject({
      success: true,
      data: { columns: 4, legacyFlag: "keep" }
    });
    expect(withPresentation).toMatchObject({
      success: true,
      data: {
        columns: 4,
        legacyFlag: "keep",
        presentation: { widgetKey: "cards_grid", preset: "solutionTabs" }
      }
    });
  });

  it("does not let passthrough legacy fields weaken the presentation boundary", () => {
    const schema = requiredExport(
      publicContracts.publicWidgetConfigSchema,
      "publicWidgetConfigSchema"
    );

    expect(
      schema.safeParse({
        columns: 4,
        presentation: {
          widgetKey: "cards_grid",
          preset: "solutionTabs",
          script: "alert(1)"
        }
      }).success
    ).toBe(false);
  });
});

describe("resolvePublicWidgetConfig", () => {
  it("preserves legacy config and supplies the default for a presentation-supported widget key", () => {
    const resolve = requiredExport(
      publicContracts.resolvePublicWidgetConfig,
      "resolvePublicWidgetConfig"
    );

    const result = resolve("inner_hero", { compact: true, legacyFlag: "keep" });

    expect(result.data).toMatchObject({
      compact: true,
      legacyFlag: "keep",
      presentation: { widgetKey: "inner_hero", preset: "default" }
    });
    expect(result.issues).toEqual([]);
  });

  it("preserves legacy fields and reports presentation on an unsupported widget key", () => {
    const resolve = requiredExport(
      publicContracts.resolvePublicWidgetConfig,
      "resolvePublicWidgetConfig"
    );

    const result = resolve("runtime_custom_widget", {
      columns: 2,
      legacyFlag: "keep",
      presentation: { widgetKey: "hero", preset: "default" }
    });

    expect(result.data).toEqual({ columns: 2, legacyFlag: "keep" });
    expect(result.issues).toEqual([
      expect.objectContaining({
        path: ["presentation"],
        message: expect.stringMatching(/does not support public presentation/i)
      })
    ]);
  });

  it("keeps legacy fields and replaces invalid presentation with the widget default plus issues", () => {
    const resolve = requiredExport(
      publicContracts.resolvePublicWidgetConfig,
      "resolvePublicWidgetConfig"
    );

    const result = resolve("hero", {
      autoplay: true,
      legacySequence: ["one", "two"],
      presentation: { widgetKey: "hero", preset: "cinematic" }
    });

    expect(result.data).toMatchObject({
      autoplay: true,
      legacySequence: ["one", "two"],
      presentation: { widgetKey: "hero", preset: "default" }
    });
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues.some((issue) => issue.path.join(".") === "presentation.preset")).toBe(
      true
    );
  });

  it("rejects a presentation discriminant that does not match the existing widget key", () => {
    const resolve = requiredExport(
      publicContracts.resolvePublicWidgetConfig,
      "resolvePublicWidgetConfig"
    );

    const result = resolve("hero", {
      headingLevel: 1,
      presentation: { widgetKey: "cards_grid", preset: "default" }
    });

    expect(result.data).toMatchObject({
      headingLevel: 1,
      presentation: { widgetKey: "hero", preset: "default" }
    });
    expect(result.issues.length).toBeGreaterThan(0);
  });
});
