import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicFeature,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../lib/types";
import { PublicPageRenderer } from "./public-page-renderer";
import {
  preloadHeroDecorations,
  preloadHomePricingCards
} from "./interaction/home-interaction-islands.client";
import { preloadStellarBackground } from "./interaction/background-islands.client";
import { preloadCustomCodeFrame } from "./custom-code/custom-code-frame-island.client";
import { LivePublicPageRenderer } from "./live-public-page-renderer";
import { LiveWidgetBlock } from "./widgets/live-widget-block";
import { preloadContactServiceRequestIsland } from "./widgets/contact-service-request-island.client";
import { TrackedLink } from "./tracked-link";
import {
  AdminPreviewContent,
  isPreviewState
} from "../app/admin-preview/admin-live-preview.client";
import { PublicColorSchemeProvider } from "./shell/public-color-scheme-provider.client";

// Resolve the route split point for synchronous React static rendering.
vi.mock("./interaction/pricing-billing-cards-island.client", async () => {
  const { PricingBillingCards } = await import("./interaction/pricing-billing-cards.client");
  return { PricingBillingCardsIsland: PricingBillingCards };
});

beforeAll(async () => {
  await Promise.all([
    preloadContactServiceRequestIsland(),
    preloadHeroDecorations(),
    preloadHomePricingCards(),
    preloadStellarBackground(),
    preloadCustomCodeFrame()
  ]);
});

const bootstrap: PublicBootstrap = {
  defaultLanguage: "ar",
  externalLinks: [
    {
      id: "google-play",
      key: "google_play",
      labelAr: "Google Play",
      labelEn: "Play Store",
      url: "https://example.test/google-play"
    },
    {
      id: "app-store",
      key: "app_store",
      labelAr: "App Store",
      labelEn: "App Store",
      url: "https://example.test/app-store"
    },
    {
      id: "platform",
      key: "platform",
      labelAr: "المنصة",
      labelEn: "Platform",
      url: "https://example.test/platform"
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

const featureCategory = {
  id: "feature-category",
  nameAr: "إدارة المهام",
  nameEn: "Task Management",
  ordering: 0,
  slugAr: "task-management",
  slugEn: "task-management"
};

function publicFeature(page: PublicPage): PublicFeature {
  return {
    category: featureCategory,
    iconKey: "layers",
    id: page.id,
    page,
    pageId: page.id,
    summaryAr: "ملخص الميزة",
    summaryEn: "Feature summary",
    showOnIndex: true
  };
}

const collections: PublicCollections = {
  blogPosts: [
    {
      excerptAr: "مقتطف",
      excerptEn: "Post excerpt",
      id: "post-1",
      slugAr: "المقال",
      slugEn: "post",
      titleAr: "المقال",
      titleEn: "Post EN"
    }
  ],
  faqs: [
    {
      answerAr: "الإجابة",
      answerEn: "Answer EN",
      id: "faq-1",
      questionAr: "السؤال",
      questionEn: "Question EN"
    }
  ],
  featureCategories: [featureCategory],
  features: [
    publicFeature({
      id: "feature-1",
      slugAr: "الميزة-الأولى",
      slugEn: "feature-one",
      titleAr: "الميزة الأولى",
      titleEn: "Feature One"
    }),
    publicFeature({
      id: "feature-2",
      slugAr: "الميزة-الثانية",
      slugEn: "feature-two",
      titleAr: "الميزة الثانية",
      titleEn: "Feature Two"
    })
  ],
  media: [],
  onboarding: {
    categories: [],
    items: [
      {
        category: null,
        descriptionAr: "وصف الفيديو",
        descriptionEn: "Video description",
        ctaLabelAr: null,
        ctaLabelEn: null,
        durationSeconds: null,
        id: "video-1",
        isFeatured: false,
        ordering: 0,
        thumbnailMediaId: null,
        titleAr: "الفيديو",
        titleEn: "Video EN",
        uploadedMediaId: null,
        videoSourceUrl: "https://example.test/video"
      }
    ],
    media: []
  },
  pricing: {
    comparisonRows: [
      {
        id: "comparison-1",
        labelAr: "المقارنة",
        labelEn: "Comparison EN",
        ordering: 0,
        values: {
          version: 1,
          group: { key: "core", labelAr: "أساسي", labelEn: "Core", ordering: 0 },
          cells: { starter: { kind: "included" } }
        }
      }
    ],
    media: [],
    modules: [],
    plans: [
      {
        ctaExternalLinkKey: null,
        ctaLabelAr: null,
        ctaLabelEn: null,
        currency: "USD",
        descriptionAr: "وصف الباقة",
        descriptionEn: "Plan description",
        details: { version: 1, features: [{ ar: "ميزة", en: "Feature" }], limits: [] },
        id: "plan-1",
        isMostPopular: false,
        key: "starter",
        monthlyPrice: 10,
        pricingType: "FIXED",
        monthlyPriceBeforeDiscount: null,
        modules: [],
        nameAr: "الأساسية",
        nameEn: "Starter",
        ordering: 0,
        yearlyPrice: null,
        yearlyPriceBeforeDiscount: null
      }
    ]
  },
  requestTypes: []
};

const baseContent: JsonObject = {
  benefits: [{ description: "Benefit body", title: "Benefit item" }],
  buttonLabel: "Download profile",
  cards_grid: [{ description: "Card body", title: "Card item" }],
  description: "Widget description",
  html: "<p>Rendered HTML</p>",
  logos: [{ label: "Client logo" }],
  mediaItems: [{ caption: "Gallery caption" }],
  primaryCtaLabel: "Primary action",
  problem_solved: [{ body: "Problem body", title: "Problem item" }],
  secondaryCtaLabel: "Secondary action",
  steps: [{ body: "Step body", title: "Step item" }],
  title: "Widget title"
};

const baseConfig: JsonObject = {
  address: "10 Example Street",
  appStoreExternalLinkKey: "app_store",
  email: "team@example.test",
  googlePlayExternalLinkKey: "google_play",
  link: "https://example.test/legacy-primary",
  mediaAlt: "Product preview",
  mediaId: "product-preview",
  pdfUrl: "https://example.test/company-profile.pdf",
  phone: "+201000000000",
  primaryCtaLink: "https://example.test/primary",
  secondaryCtaLink: "https://example.test/secondary",
  showBreadcrumbs: true,
  whatsapp: "+201111111111"
};

function widgetFixture(key: string, overrides: Partial<PublicPageWidget> = {}): PublicPageWidget {
  return {
    config: baseConfig,
    contentAr: { description: "الوصف العربي", title: "العنوان العربي" },
    contentEn: baseContent,
    id: `widget-${key}`,
    ordering: 0,
    widgetDefinition: {
      id: `definition-${key}`,
      key,
      nameAr: "قسم",
      nameEn: "Section"
    },
    ...overrides
  };
}

function pageFixture(widgets: PublicPageWidget[]): PublicPage {
  return {
    id: "page",
    parent: {
      id: "parent",
      slugAr: "الأصل",
      slugEn: "parent",
      titleAr: "الأصل",
      titleEn: "Parent"
    },
    slugAr: "الصفحة",
    slugEn: "page",
    titleAr: "عنوان الصفحة",
    titleEn: "Page title",
    widgets
  };
}

function renderWidget(
  key: string,
  overrides: Partial<PublicPageWidget> = {},
  language: SupportedLanguage = "en"
) {
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={collections}
      language={language}
      page={pageFixture([widgetFixture(key, overrides)])}
    />
  );
}

type TrackedLinkContract = {
  eventName: string;
  href: string;
};

function trackedLinksFrom(node: ReactNode): TrackedLinkContract[] {
  if (Array.isArray(node)) return node.flatMap(trackedLinksFrom);
  if (!isValidElement(node)) return [];

  const props = node.props as { children?: ReactNode };
  if (node.type === TrackedLink) {
    const trackedProps = node.props as { eventName: string; href: string };
    return [{ eventName: trackedProps.eventName, href: trackedProps.href }];
  }
  if (typeof node.type === "function") {
    const component = node.type as (componentProps: typeof props) => ReactNode;
    return trackedLinksFrom(component(props));
  }
  return trackedLinksFrom(props.children);
}

function trackedLinksFor(key: string, overrides: Partial<PublicPageWidget> = {}) {
  return trackedLinksFrom(
    PublicPageRenderer({
      bootstrap,
      collections,
      language: "en",
      page: pageFixture([widgetFixture(key, overrides)])
    })
  );
}

async function renderLivePage(
  page: PublicPage,
  inputBootstrap: PublicBootstrap = bootstrap,
  language: SupportedLanguage = "en"
) {
  return renderToStaticMarkup(
    await LivePublicPageRenderer({
      bootstrap: inputBootstrap,
      collections,
      language,
      page
    })
  );
}

describe("LivePublicPageRenderer family parity", () => {
  it.each([
    ["home", "hero", "homeHeroV2", "Widget title"],
    ["about", "inner_hero", "aboutHero", "Widget title"],
    ["features", "inner_hero", "featuresIndexHero", "Widget title"],
    ["feature-detail", "feature_detail_hero", "featureDetailHero", "every task"],
    ["pricing", "inner_hero", "pricingHero", "Widget title"],
    ["blogs", "inner_hero", "blogsIndexHero", "Widget title"],
    ["onboarding", "inner_hero", "onboardingHero", "Widget title"],
    ["faqs", "cta_banner", "faqsCta", "Widget title"],
    ["contact", "inner_hero", "contactHero", "Widget title"],
    ["policy", "inner_hero", "policyHero", "Widget title"],
    ["legacy", "rich_text", null, "Widget title"]
  ] as const)("matches the synchronous %s family", async (family, key, preset, marker) => {
    const featureDetailContent = {
      description: "Plan clear work with one shared source of truth.",
      eyebrow: "Task management",
      primaryCtaLabel: "Start free trial",
      secondaryCtaLabel: "See pricing",
      title: "Bring <highlight>every task</highlight> into focus",
      trustItems: ["free", "secure", "ready"].map((id) => ({
        iconKey: "shield",
        id,
        label: `Trust ${id}`
      }))
    };
    const widget = widgetFixture(key, {
      config: preset
        ? {
            ...baseConfig,
            ...(family === "feature-detail" ? { featureDetail: { mediaId: "hero-media" } } : {}),
            presentation: { preset, widgetKey: key }
          }
        : baseConfig,
      ...(family === "feature-detail"
        ? { contentAr: featureDetailContent, contentEn: featureDetailContent }
        : {})
    });
    const page = pageFixture([widget]);
    const previewMarkup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={page}
      />
    );

    const liveMarkup = await renderLivePage(page);

    expect(liveMarkup).toBe(previewMarkup);
    expect(liveMarkup).toContain(marker);
  });

  it("preserves hidden omission, media lookup, and the Custom Code sandbox", async () => {
    const customCodeId = "11111111-1111-4111-8111-111111111111";
    const token = "22222222-2222-4222-8222-222222222222";
    const page = pageFixture([
      widgetFixture("hero", { status: "DRAFT" }),
      widgetFixture("hero", {
        id: "widget-live-hero",
        config: {
          ...baseConfig,
          mediaId: "product-preview",
          presentation: { preset: "homeHeroV2", widgetKey: "hero" }
        }
      }),
      widgetFixture("custom_code", {
        id: customCodeId,
        contentAr: { version: 1, frameTitle: "محتوى مخصص" },
        contentEn: { version: 1, frameTitle: "Custom content" },
        config: {
          version: 1,
          frame: {
            layout: "contained",
            minHeight: 160,
            fallbackHeight: 480,
            maxHeight: 2400
          },
          instanceToken: token
        }
      })
    ]);
    const mediaBootstrap = {
      ...bootstrap,
      media: [
        {
          altTextAr: "لوحة المنتج",
          altTextEn: "Product dashboard",
          height: 391,
          id: "product-preview",
          mimeType: "image/webp",
          url: "/uploads/product-preview.webp",
          variants: [],
          width: 945
        }
      ]
    } satisfies PublicBootstrap;

    const markup = await renderLivePage(page, mediaBootstrap);

    expect(markup).not.toContain("widget-hero");
    expect(markup).toContain('data-media-id="product-preview"');
    expect(markup).toContain(
      `/__sandbox/custom-code/${customCodeId}?language=en&amp;instance=${token}`
    );
    expect(markup).toContain('sandbox="allow-scripts"');
  });

  it("matches fail-closed unknown-widget behavior and rejects unknown dispatches", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const page = pageFixture([
      widgetFixture("internal_only", {
        contentEn: { title: "INTERNAL UNKNOWN WIDGET CONTENT" }
      })
    ]);

    await expect(renderLivePage(page)).resolves.toBe("");
    expect(warning).toHaveBeenCalledOnce();
    await expect(
      LiveWidgetBlock({
        bootstrap,
        collections,
        language: "en",
        mediaById: new Map(),
        page,
        widget: {
          config: {},
          content: {},
          fallbackContent: {},
          id: "unknown",
          key: "rich_text",
          presentation: { dispatch: "unknown" }
        } as never
      })
    ).rejects.toThrow("Unhandled public widget presentation");

    warning.mockRestore();
  });
});

describe("PublicPageRenderer legacy widget compatibility", () => {
  it.each([
    ["hero", "<h1>Widget title</h1>"],
    ["inner_hero", "compact-hero"],
    ["rich_text", '<div class="rich-text"><p>Rendered HTML</p></div>'],
    ["cards_grid", "Card item"],
    ["logo_grid", "Client logo"],
    ["feature_listing", "Feature One"],
    ["feature_detail_hero", '<section class="section hero ">'],
    ["problem_solved", "Problem item"],
    ["how_it_works", "Step item"],
    ["benefits", "Benefit item"],
    ["media_gallery", "Gallery caption"],
    ["pricing_teaser", "Starter"],
    ["pricing_plans", "Plan description"],
    ["comparison_table", "Comparison EN"],
    ["faq_accordion", "Question EN"],
    ["blog_listing", "Post EN"],
    ["blog_post_content", "Rendered HTML"],
    ["cta_banner", "cta-band"],
    ["contact_info", "10 Example Street"],
    ["service_request_form", '<form class="contact-form"'],
    ["app_store_links", "Play Store"],
    ["company_profile_download", "Download profile"],
    ["our_platforms", "Platform"],
    ["onboarding_videos", "Video EN"],
    ["policy_rich_text", "Rendered HTML"]
  ])("preserves the %s renderer family", (key, marker) => {
    expect(renderWidget(key)).toContain(marker);
  });

  it("preserves field-by-field and item-array fallback instead of merging localized objects", () => {
    const hero = renderWidget("hero", {
      contentAr: {
        description: "Arabic fallback description",
        primaryCtaLabel: "Arabic fallback CTA",
        title: "العنوان العربي"
      },
      contentEn: { description: "", primaryCtaLabel: "", title: "English requested title" }
    });
    const cards = renderWidget("cards_grid", {
      contentAr: { cards_grid: [{ title: "Arabic fallback card" }] },
      contentEn: { cards_grid: [], title: "English cards title" }
    });
    const arabicHero = renderWidget(
      "hero",
      {
        contentAr: { description: "", primaryCtaLabel: "", title: "العنوان العربي المطلوب" },
        contentEn: {
          description: "English fallback description",
          primaryCtaLabel: "English fallback CTA",
          title: "English fallback title"
        }
      },
      "ar"
    );

    expect(hero).toContain("English requested title");
    expect(hero).toContain("Arabic fallback description");
    expect(hero).toContain("Arabic fallback CTA");
    expect(hero).not.toContain("العنوان العربي");
    expect(cards).toContain("Arabic fallback card");
    expect(arabicHero).toContain("العنوان العربي المطلوب");
    expect(arabicHero).toContain("English fallback description");
    expect(arabicHero).toContain("English fallback CTA");
    expect(arabicHero).not.toContain("English fallback title");
  });

  it("preserves collection ordering", () => {
    const markup = renderWidget("feature_listing");

    expect(markup.indexOf("Feature One")).toBeLessThan(markup.indexOf("Feature Two"));
  });

  it("preserves empty rendering for non-object localized content", () => {
    const markup = renderWidget("cards_grid", { contentAr: "invalid", contentEn: [] });

    expect(markup).toContain('<div class="card-grid"></div>');
    expect(markup).not.toContain("undefined");
  });

  it("preserves the no-widgets localized page-title fallback", () => {
    const markup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture([])}
      />
    );

    expect(markup).toBe(
      '<section class="section"><div class="container narrow"><h1>Page title</h1></div></section>'
    );
  });

  it("renders the reusable bilingual status message with a localized Home action", () => {
    const english = renderWidget("status_message", {
      config: { primaryCtaLink: "/" },
      contentEn: {
        description: "The requested page is unavailable.",
        eyebrow: "Error 404",
        primaryCtaLabel: "Back to home",
        title: "Page not found"
      }
    });
    const arabic = renderWidget(
      "status_message",
      {
        config: { primaryCtaLink: "/" },
        contentAr: {
          description: "الصفحة المطلوبة غير متاحة.",
          eyebrow: "خطأ 404",
          primaryCtaLabel: "العودة إلى الرئيسية",
          title: "الصفحة غير موجودة"
        }
      },
      "ar"
    );

    expect(english).toContain('class="status-message"');
    expect(english).toContain("Page not found");
    expect(english).toContain('href="/en"');
    expect(english).toContain('data-analytics-event="not_found_home_click"');
    expect(arabic).toContain("الصفحة غير موجودة");
    expect(arabic).toContain('href="/"');
  });

  it("keeps hidden sections visible only through the editor preview boundary", () => {
    const previewMarkup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture([widgetFixture("hero", { status: "DRAFT" })])}
        preview={{ kind: "composition", selectedWidgetId: "widget-hero" }}
      />
    );
    const guestMarkup = renderWidget("hero", { status: "DRAFT" });

    expect(previewMarkup).toContain("admin-preview-widget-boundary is-selected is-hidden");
    expect(previewMarkup).toContain("Hidden from website");
    expect(previewMarkup).toContain("Widget title");
    expect(guestMarkup).toBe("");
    expect(guestMarkup).not.toContain("admin-preview-widget-boundary");
    expect(guestMarkup).not.toContain("Hidden from website");
  });

  it("localizes editor chrome from the Admin locale independently of content", () => {
    const preview = {
      adminLocale: "ar" as const,
      kind: "composition" as const,
      selectedWidgetId: "widget-hero"
    };
    const markup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture([widgetFixture("hero")])}
        preview={preview}
      />
    );

    expect(markup).toContain("Widget title");
    expect(markup).toContain('role="toolbar" dir="rtl"');
    expect(markup).toContain('aria-label="تعديل القسم"');
    expect(markup).not.toContain('aria-label="Edit Section"');
  });

  it("renders real thumbnail content without the public shell or editing boundaries", () => {
    const page = pageFixture([widgetFixture("hero")]);
    const thumbnail = renderToStaticMarkup(
      <AdminPreviewContent
        bootstrap={bootstrap}
        collections={collections}
        preview={{
          adminLocale: "en",
          colorScheme: "system",
          language: "en",
          media: [],
          mode: "thumbnail",
          page,
          viewportHeight: 560
        }}
      />
    );
    const composition = renderToStaticMarkup(
      <PublicColorSchemeProvider initialPreference="system">
        <AdminPreviewContent
          bootstrap={bootstrap}
          collections={collections}
          preview={{
            adminLocale: "en",
            colorScheme: "system",
            language: "en",
            media: [],
            mode: "composition",
            page,
            viewportHeight: 900
          }}
        />
      </PublicColorSchemeProvider>
    );

    expect(thumbnail).toContain("Widget title");
    expect(thumbnail).not.toContain("site-shell");
    expect(thumbnail).not.toContain("admin-preview-widget-boundary");
    expect(thumbnail).not.toContain('role="toolbar"');
    expect(composition).toContain("site-shell");
    expect(composition).toContain("admin-preview-widget-boundary");
  });

  it("accepts only explicit preview modes", () => {
    const page = pageFixture([widgetFixture("hero")]);
    const valid = {
      adminLocale: "en",
      colorScheme: "system",
      language: "en",
      media: [],
      mode: "composition",
      page,
      viewportHeight: 900
    };

    expect(isPreviewState(valid)).toBe(true);
    expect(isPreviewState({ ...valid, mode: "unknown" })).toBe(false);
    expect(isPreviewState({ ...valid, mode: undefined })).toBe(false);
    expect(isPreviewState({ ...valid, colorScheme: "unknown" })).toBe(false);
    expect(isPreviewState({ ...valid, colorScheme: undefined })).toBe(false);

    const popup = {
      adminLocale: "ar",
      colorScheme: "dark",
      language: "ar",
      media: [],
      mode: "popup",
      popup: {
        id: "campaign-1",
        kind: "OFFER",
        publicRevision: 1,
        delayMs: 0,
        content: {
          headline: "عرض",
          description: "وصف",
          benefits: [],
          ctaLabel: "",
          dismissLabel: "عدم الإظهار",
          closeLabel: "إغلاق",
          imageAlt: "صورة"
        },
        cta: null,
        media: {
          id: "media-1",
          url: "/offer.webp",
          mimeType: "image/webp",
          altText: "صورة",
          variants: []
        }
      },
      viewportHeight: 900
    };
    expect(isPreviewState(popup)).toBe(true);
    expect(isPreviewState({ ...popup, popup: { ...popup.popup, nameEn: "Private" } })).toBe(false);
  });

  it("merges draft-referenced preview media into the public renderer", () => {
    const markup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture([
          widgetFixture("hero", {
            config: {
              ...baseConfig,
              mediaId: "preview-media",
              presentation: { preset: "homeHeroV2", widgetKey: "hero" }
            }
          })
        ])}
        preview={{
          kind: "composition",
          media: [
            {
              altTextAr: "لوحة",
              altTextEn: "Dashboard",
              height: 391,
              id: "preview-media",
              mimeType: "image/png",
              url: "https://cdn.example.test/preview.png",
              variants: [],
              width: 945
            }
          ],
          selectedWidgetId: "widget-hero"
        }}
      />
    );

    expect(markup).toContain('data-media-id="preview-media"');
    expect(markup).toContain('src="https://cdn.example.test/preview.png"');
  });

  it("preserves CTA link precedence, secondary CTA, and tracking names", () => {
    expect(trackedLinksFor("hero")).toEqual([
      { eventName: "public_cta_click", href: "https://example.test/primary" },
      { eventName: "public_cta_click", href: "https://example.test/secondary" }
    ]);
    expect(
      trackedLinksFor("hero", {
        config: { link: "https://example.test/legacy-only" },
        contentEn: { primaryCtaLabel: "Legacy link" }
      })
    ).toEqual([{ eventName: "public_cta_click", href: "https://example.test/legacy-only" }]);
  });

  it("preserves app-store, generic external, and company-profile tracking contracts", () => {
    expect(trackedLinksFor("app_store_links")).toEqual([
      { eventName: "google_play_click", href: "https://example.test/google-play" },
      { eventName: "app_store_click", href: "https://example.test/app-store" }
    ]);
    expect(trackedLinksFor("our_platforms")).toContainEqual({
      eventName: "external_link_click",
      href: "https://example.test/platform"
    });
    expect(trackedLinksFor("company_profile_download")).toEqual([
      {
        eventName: "company_profile_download_click",
        href: "https://example.test/company-profile.pdf"
      }
    ]);
  });

  it("omits unknown widget details from markup and reports them once", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const markup = renderWidget("internal_only", {
      contentEn: { title: "INTERNAL UNKNOWN WIDGET CONTENT" }
    });

    expect(markup).toBe("");
    expect(markup).not.toContain("internal_only");
    expect(markup).not.toContain("INTERNAL UNKNOWN WIDGET CONTENT");
    expect(warning).toHaveBeenCalledOnce();

    warning.mockRestore();
  });

  it("omits a widget with no definition without warning or public leakage", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const missingDefinition = widgetFixture("hero", {
      contentEn: { title: "MISSING DEFINITION CONTENT" },
      widgetDefinition: undefined
    });
    const markup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture([missingDefinition])}
      />
    );

    expect(markup).toBe("");
    expect(markup).not.toContain("MISSING DEFINITION CONTENT");
    expect(warning).not.toHaveBeenCalled();

    warning.mockRestore();
  });

  it("routes custom_code around the generic presentation view model", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const token = "22222222-2222-4222-8222-222222222222";
    const markup = renderToStaticMarkup(
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={collections}
        language="en"
        page={pageFixture([
          widgetFixture("custom_code", {
            id,
            contentAr: { version: 1, frameTitle: "محتوى مخصص" },
            contentEn: { version: 1, frameTitle: "Custom content" },
            config: {
              version: 1,
              frame: {
                layout: "contained",
                minHeight: 160,
                fallbackHeight: 480,
                maxHeight: 2400
              },
              instanceToken: token
            }
          })
        ])}
      />
    );

    expect(markup).toContain(`/__sandbox/custom-code/${id}?language=en&amp;instance=${token}`);
    expect(markup).toContain('sandbox="allow-scripts"');
  });
});
