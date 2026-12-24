import { describe, expect, it, vi } from "vitest";

import {
  aboutCapablePublicWidgetPresets,
  blogsCapablePublicWidgetPresets,
  contactCapablePublicWidgetPresets,
  faqsCapablePublicWidgetPresets,
  featureDetailCapablePublicWidgetPresets,
  homeCapablePublicWidgetPresets,
  onboardingCapablePublicWidgetPresets,
  policyCapablePublicWidgetPresets,
  pricingCapablePublicWidgetPresets,
  publicWidgetKeyCapabilities
} from "../components/widgets/widget-types";
import type { JsonObject, JsonValue, PublicPageWidget, SupportedLanguage } from "./types";
import { buildPublicWidgetViewModel } from "./widget-view-model";
import { publicWidgetKeys } from "./widget-registry";

function widgetFixture(
  key: string | undefined,
  overrides: Partial<
    Pick<PublicPageWidget, "config" | "contentAr" | "contentEn" | "widgetDefinition">
  > = {}
): PublicPageWidget {
  return {
    id: key ? `widget-${key}` : "widget-missing-definition",
    contentAr: {},
    contentEn: {},
    ordering: 0,
    ...(key === undefined
      ? {}
      : {
          widgetDefinition: {
            id: `definition-${key || "missing-key"}`,
            key,
            nameAr: "قسم",
            nameEn: "Section"
          }
        }),
    ...overrides
  };
}

const expectedCapabilities = {
  app_store_links: "home-capable",
  benefits: "home-capable",
  blog_listing: "blogs-capable",
  blog_post_content: "legacy",
  feature_guide: "legacy",
  cards_grid: "home-capable",
  comparison_table: "pricing-capable",
  company_profile_download: "home-capable",
  contact_info: "contact-capable",
  cta_banner: "home-capable",
  faq_accordion: "home-capable",
  feature_detail_hero: "feature-detail-capable",
  feature_listing: "home-capable",
  hero: "home-capable",
  how_it_works: "pricing-capable",
  inner_hero: "pricing-capable",
  logo_grid: "home-capable",
  media_gallery: "feature-detail-capable",
  onboarding_videos: "onboarding-capable",
  our_platforms: "legacy",
  policy_rich_text: "policy-capable",
  pricing_plans: "pricing-capable",
  pricing_teaser: "home-capable",
  problem_solved: "feature-detail-capable",
  rich_text: "legacy",
  service_request_form: "contact-capable",
  status_message: "legacy"
} as const;

describe("buildPublicWidgetViewModel", () => {
  it("resolves only the active language's artwork for SSR and the editor preview", () => {
    const logos = [{ id: "organization", mediaId: "logo" }];
    const widget = widgetFixture("hero", {
      contentAr: { evidenceLogos: logos },
      contentEn: { evidenceLogos: logos },
      config: {
        desktopMediaId: "shared-device",
        localizedImages: [
          { path: ["desktopMediaId"], mediaIdAr: "arabic-device" },
          { path: ["evidenceLogos", "organization", "mediaId"], mediaIdEn: "english-logo" }
        ]
      }
    });
    expect(buildPublicWidgetViewModel(widget, "ar")).toMatchObject({
      config: { desktopMediaId: "arabic-device" },
      content: { evidenceLogos: logos }
    });
    const english = buildPublicWidgetViewModel(widget, "en");
    expect(english).toMatchObject({
      config: { desktopMediaId: "shared-device" },
      content: { evidenceLogos: [{ id: "organization", mediaId: "english-logo" }] }
    });
    expect(english?.config).not.toHaveProperty("localizedImages");
    expect(widget.contentEn).toEqual({ evidenceLogos: logos });
  });
  it("normalizes all registered keys and declares every dispatch capability", () => {
    const defaultHomeKeys = new Set([
      "blog_listing",
      "company_profile_download",
      "cta_banner",
      "faq_accordion",
      "logo_grid",
      "pricing_teaser"
    ]);
    expect(publicWidgetKeyCapabilities).toEqual(expectedCapabilities);
    expect(Object.keys(publicWidgetKeyCapabilities).sort()).toEqual([...publicWidgetKeys].sort());

    for (const key of publicWidgetKeys) {
      const model = buildPublicWidgetViewModel(widgetFixture(key), "en");
      expect(model, key).not.toBeNull();
      expect(model?.key, key).toBe(key);
      const pricing = key === "pricing_plans" || key === "comparison_table";
      expect(model?.presentation.dispatch, key).toBe(
        pricing ? "pricing" : defaultHomeKeys.has(key) ? "home" : "legacy"
      );
    }
  });

  it("declares all 17 approved Home presentation mappings", () => {
    expect(homeCapablePublicWidgetPresets).toEqual([
      { preset: "homeHeroV2", widgetKey: "hero" },
      { preset: "showcaseSlider", widgetKey: "cards_grid" },
      { preset: "featuresWheelV2", widgetKey: "cards_grid" },
      { preset: "mediaSplit", widgetKey: "benefits" },
      { preset: "editorialFeature", widgetKey: "benefits" },
      { preset: "capabilityColumns", widgetKey: "feature_listing" },
      { preset: "useCasesSlider", widgetKey: "feature_listing" },
      { preset: "default", widgetKey: "pricing_teaser" },
      { preset: "solutionTabs", widgetKey: "cards_grid" },
      { preset: "mobileShowcase", widgetKey: "app_store_links" },
      { preset: "integrationsOrbit", widgetKey: "logo_grid" },
      { preset: "default", widgetKey: "logo_grid" },
      { preset: "testimonialCarousel", widgetKey: "cards_grid" },
      { preset: "default", widgetKey: "blog_listing" },
      { preset: "default", widgetKey: "company_profile_download" },
      { preset: "default", widgetKey: "faq_accordion" },
      { preset: "storeDownload", widgetKey: "app_store_links" },
      { preset: "default", widgetKey: "cta_banner" }
    ]);

    for (const presentation of homeCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, {
          config: {
            presentation: {
              preset: presentation.preset,
              widgetKey: presentation.widgetKey
            }
          }
        }),
        "en"
      );
      expect(model?.presentation.dispatch, `${presentation.widgetKey}/${presentation.preset}`).toBe(
        "home"
      );
    }
  });

  it("declares the four policy presentation mappings", () => {
    expect(policyCapablePublicWidgetPresets).toEqual([
      { preset: "policyHero", widgetKey: "inner_hero" },
      { preset: "policyDocument", widgetKey: "policy_rich_text" },
      { preset: "policyRelated", widgetKey: "cards_grid" },
      { preset: "policyCta", widgetKey: "cta_banner" }
    ]);
  });

  it("dispatches the seven approved Feature Detail presets", () => {
    expect(featureDetailCapablePublicWidgetPresets).toEqual([
      { preset: "featureDetailHero", widgetKey: "feature_detail_hero" },
      { preset: "featureDetailProblem", widgetKey: "problem_solved" },
      { preset: "featureDetailProcess", widgetKey: "how_it_works" },
      { preset: "featureDetailBenefits", widgetKey: "benefits" },
      { preset: "featureDetailMedia", widgetKey: "media_gallery" },
      { preset: "featureDetailRelated", widgetKey: "feature_listing" },
      { preset: "featureDetailCta", widgetKey: "cta_banner" }
    ]);

    for (const presentation of featureDetailCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, { config: { presentation } }),
        "en"
      );
      expect(model?.presentation.dispatch, `${presentation.widgetKey}/${presentation.preset}`).toBe(
        "feature-detail"
      );
    }
  });

  it("dispatches all six approved Pricing presets", () => {
    expect(pricingCapablePublicWidgetPresets).toHaveLength(6);
    for (const presentation of pricingCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, {
          config: { presentation }
        }),
        "en"
      );
      expect(model?.presentation.dispatch).toBe("pricing");
    }
  });

  it("dispatches the Blog index and related articles without changing Home defaults", () => {
    expect(blogsCapablePublicWidgetPresets).toEqual([
      { preset: "blogsIndexHero", widgetKey: "inner_hero" },
      { preset: "blogsFeatured", widgetKey: "blog_listing" },
      { preset: "blogsIndex", widgetKey: "blog_listing" },
      { preset: "blogsRelated", widgetKey: "blog_listing" },
      { preset: "blogsIndexCta", widgetKey: "cta_banner" }
    ]);
    for (const presentation of blogsCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, { config: { presentation } }),
        "en"
      );
      expect(model?.presentation.dispatch).toBe("blogs");
    }
  });

  it("dispatches the four approved Onboarding presets", () => {
    expect(onboardingCapablePublicWidgetPresets).toEqual([
      { preset: "onboardingHero", widgetKey: "inner_hero" },
      { preset: "onboardingLearningPath", widgetKey: "cards_grid" },
      { preset: "onboardingLibrary", widgetKey: "onboarding_videos" },
      { preset: "onboardingCta", widgetKey: "cta_banner" }
    ]);
    for (const presentation of onboardingCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, { config: { presentation } }),
        "en"
      );
      expect(model?.presentation.dispatch).toBe("onboarding");
    }
  });

  it("dispatches the three dedicated FAQs presets", () => {
    expect(faqsCapablePublicWidgetPresets).toEqual([
      { preset: "faqsDirectory", widgetKey: "faq_accordion" },
      { preset: "faqsNextSteps", widgetKey: "cards_grid" },
      { preset: "faqsCta", widgetKey: "cta_banner" }
    ]);
    for (const presentation of faqsCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, { config: { presentation } }),
        "en"
      );
      expect(model?.presentation.dispatch).toBe("faqs");
    }
  });

  it("dispatches the four approved Contact presets", () => {
    expect(contactCapablePublicWidgetPresets).toEqual([
      { preset: "contactHero", widgetKey: "inner_hero" },
      { preset: "contactDetails", widgetKey: "contact_info" },
      { preset: "contactServiceRequest", widgetKey: "service_request_form" },
      { preset: "contactHelpPaths", widgetKey: "cards_grid" }
    ]);
    for (const presentation of contactCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, { config: { presentation } }),
        "en"
      );
      expect(model?.presentation.dispatch).toBe("contact");
    }
  });

  it("declares and dispatches the ten approved About presentation mappings", () => {
    expect(aboutCapablePublicWidgetPresets).toEqual([
      { preset: "aboutHero", widgetKey: "inner_hero" },
      { preset: "aboutReasons", widgetKey: "cards_grid" },
      { preset: "aboutOriginTimeline", widgetKey: "how_it_works" },
      { preset: "aboutStory", widgetKey: "rich_text" },
      { preset: "aboutPrinciples", widgetKey: "cards_grid" },
      { preset: "aboutCapabilities", widgetKey: "cards_grid" },
      { preset: "aboutResults", widgetKey: "cards_grid" },
      { preset: "aboutBrands", widgetKey: "logo_grid" },
      { preset: "aboutCta", widgetKey: "cta_banner" }
    ]);

    for (const presentation of aboutCapablePublicWidgetPresets) {
      const model = buildPublicWidgetViewModel(
        widgetFixture(presentation.widgetKey, {
          config: {
            presentation: {
              preset: presentation.preset,
              widgetKey: presentation.widgetKey
            }
          }
        }),
        "en"
      );
      expect(model?.presentation.dispatch, `${presentation.widgetKey}/${presentation.preset}`).toBe(
        "about"
      );
    }
  });

  it.each([
    ["ar", { ar: "العنوان العربي" }, { en: "English title" }],
    ["en", { en: "English title" }, { ar: "العنوان العربي" }]
  ] as const)(
    "keeps requested and fallback %s content separate",
    (language, expectedContent, expectedFallback) => {
      const source = widgetFixture("hero", {
        contentAr: { ar: "العنوان العربي", marker: "ar" },
        contentEn: { en: "English title", marker: "en" }
      });
      const before = structuredClone(source);

      const model = buildPublicWidgetViewModel(source, language as SupportedLanguage);

      expect(model?.content).toMatchObject(expectedContent);
      expect(model?.fallbackContent).toMatchObject(expectedFallback);
      expect(model?.content.marker).toBe(language);
      expect(model?.fallbackContent.marker).toBe(language === "ar" ? "en" : "ar");
      expect(source).toEqual(before);
    }
  );

  it("normalizes valid presentation while preserving every legacy config key", () => {
    const legacyConfig: JsonObject = {
      appStoreExternalLinkKey: "app_store",
      googlePlayExternalLinkKey: "google_play",
      link: "https://example.test/fallback",
      pdfUrl: "https://example.test/company.pdf",
      primaryCtaLink: "https://example.test/primary",
      secondaryCtaLink: "https://example.test/secondary"
    };
    const model = buildPublicWidgetViewModel(
      widgetFixture("hero", {
        config: {
          ...legacyConfig,
          presentation: { preset: "homeHeroV2", widgetKey: "hero" }
        }
      }),
      "en"
    );

    expect(model?.config).toMatchObject(legacyConfig);
    expect(model?.config.presentation).toMatchObject({
      preset: "homeHeroV2",
      widgetKey: "hero"
    });
    expect(model?.presentation).toMatchObject({
      dispatch: "home",
      value: { preset: "homeHeroV2", widgetKey: "hero" }
    });
  });

  it("falls invalid or missing supported presentation back to default without losing CTA config", () => {
    for (const presentation of [
      { preset: "cinematic", widgetKey: "hero" },
      undefined
    ] satisfies Array<JsonValue | undefined>) {
      const config: JsonObject = {
        link: "https://example.test/fallback",
        primaryCtaLink: "https://example.test/primary",
        ...(presentation ? { presentation } : {})
      };
      const model = buildPublicWidgetViewModel(widgetFixture("hero", { config }), "en");

      expect(model?.config).toMatchObject({
        link: "https://example.test/fallback",
        presentation: { preset: "default", widgetKey: "hero" },
        primaryCtaLink: "https://example.test/primary"
      });
      expect(model?.presentation).toMatchObject({
        dispatch: "legacy",
        value: { preset: "default", widgetKey: "hero" }
      });
    }
  });

  it("replaces a mismatched policy presentation with the safe default", () => {
    const model = buildPublicWidgetViewModel(
      widgetFixture("policy_rich_text", {
        config: {
          link: "https://example.test/preserved",
          presentation: { preset: "homeHeroV2", widgetKey: "hero" }
        }
      }),
      "en"
    );

    expect(model?.config).toMatchObject({
      link: "https://example.test/preserved",
      presentation: { preset: "default", widgetKey: "policy_rich_text" }
    });
    expect(model?.presentation).toMatchObject({
      dispatch: "legacy",
      value: { preset: "default", widgetKey: "policy_rich_text" }
    });
  });

  it.each([
    [[], "not-an-object"],
    [null, false]
  ] satisfies Array<[JsonValue, JsonValue]>)(
    "normalizes non-object localized payloads to empty objects",
    (contentAr, contentEn) => {
      const model = buildPublicWidgetViewModel(
        widgetFixture("cards_grid", { contentAr, contentEn }),
        "en"
      );

      expect(model?.content).toEqual({});
      expect(model?.fallbackContent).toEqual({});
    }
  );

  it("omits missing definitions and missing definition keys without warnings", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(buildPublicWidgetViewModel(widgetFixture(undefined), "en")).toBeNull();
    expect(buildPublicWidgetViewModel(widgetFixture(""), "en")).toBeNull();
    expect(warning).not.toHaveBeenCalled();

    warning.mockRestore();
  });

  it("omits and reports an unknown key through the server warning boundary", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(buildPublicWidgetViewModel(widgetFixture("internal_only"), "en")).toBeNull();
    expect(warning).toHaveBeenCalledOnce();
    expect(warning).toHaveBeenCalledWith("[public-widget] omitted unknown widget definition", {
      key: "internal_only",
      widgetId: "widget-internal_only"
    });

    warning.mockRestore();
  });
});
