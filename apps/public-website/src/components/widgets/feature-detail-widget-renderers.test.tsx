import { asObject } from "../../lib/i18n";
import type { FeatureDetailLayout, PublicMedia } from "@taskedin/shared-types-validation";
import type {
  PublicPage,
  PublicBootstrap,
  PublicCollections,
  SupportedLanguage
} from "../../lib/types";
import {
  baseCollections,
  bootstrap,
  detailWidget,
  media,
  parentPage,
  relatedFeatures,
  trustItems,
  widgetPairs
} from "./feature-detail-fixtures";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import { PublicPageRenderer } from "../public-page-renderer";
import { preloadFeatureDetailTour } from "../interaction/feature-detail-tour-island.client";
import { preloadPolicyTableOfContentsIsland } from "../interaction/policy-toc-island.client";

beforeAll(async () => {
  await Promise.all([preloadFeatureDetailTour(), preloadPolicyTableOfContentsIsland()]);
});

function renderDetail(
  language: SupportedLanguage,
  options: {
    bootstrap?: PublicBootstrap;
    collections?: PublicCollections;
    layout?: FeatureDetailLayout;
    preview?: boolean;
    widgets?: PublicPage["widgets"];
  } = {}
) {
  const page: PublicPage = {
    id: "feature-page",
    parent: parentPage,
    purpose: "FEATURE_DETAIL",
    slugAr: "project-task-management",
    slugEn: "project-task-management",
    titleAr: "إدارة المشاريع والمهام",
    titleEn: "Task & Project Management",
    widgets:
      options.widgets ??
      widgetPairs.map(([key, preset], index) => detailWidget(key, preset, index, options.layout))
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={options.bootstrap ?? bootstrap}
      collections={options.collections ?? baseCollections}
      language={language}
      page={page}
      preview={options.preview ? { kind: "composition" } : undefined}
    />
  );
}

describe("Feature Detail widget renderers", () => {
  it.each(["ar", "en"] as const)(
    "renders every isolated %s section in all three library layouts",
    (language) => {
      for (const layout of ["v1", "v2", "v3"] as const) {
        for (const [key, preset] of widgetPairs) {
          const page: PublicPage = {
            id: "block-preview",
            purpose: "FEATURE_DETAIL",
            slugAr: "",
            slugEn: "",
            titleAr: "قسم",
            titleEn: "Section",
            widgets: [detailWidget(key, preset, 0, layout)]
          };
          for (const kind of ["thumbnail", "composition"] as const) {
            const markup = renderToStaticMarkup(
              <PublicPageRenderer
                bootstrap={bootstrap}
                collections={baseCollections}
                language={language}
                page={page}
                preview={{ kind }}
              />
            );
            expect(markup).toContain(`feature-detail-section--${layout}`);
            expect(markup).toContain(`data-widget-preset="${preset}"`);
            expect(markup).toContain(language === "ar" ? "محتوى عربي" : "English content");
          }
        }
      }
    }
  );

  it.each(["ar", "en"] as const)(
    "preserves both Trust Banner actions and trust items in %s",
    (language) => {
      for (const layout of ["v1", "v2"] as const) {
        const markup = renderDetail(language, { layout });
        const bannerShell = markup
          .split("feature-detail-section--featureDetailCta")[1]
          ?.split(">")[0];
        expect(bannerShell).not.toContain("data-section-decorations");
        const banner =
          markup.split('data-widget-preset="featureDetailCta"')[1]?.split("</section>")[0] ?? "";
        expect(banner).toContain(`dir="${language === "ar" ? "rtl" : "ltr"}"`);
        expect(banner).toContain('href="https://example.test/free-trial"');
        expect(banner).toContain("/contact-us");
        expect(banner.match(/<a /g)).toHaveLength(2);
        for (const { label } of trustItems) expect(banner).toContain(label);
      }
    }
  );

  it("connects the V1 hero to the tour and localizes the V2 guide navigation", () => {
    expect(renderDetail("en", { layout: "v1" })).toContain('href="#detail-4-heading"');
    const guide = renderDetail("ar", { layout: "v2" });
    expect(guide).toContain('aria-label="في هذه الصفحة"');
    expect(guide).toContain('href="#detail-2-heading"');
    expect(guide).toContain('id="detail-2-heading"');
  });

  it("respects explicit tour and breadcrumb settings with a managed destination", () => {
    const hero = detailWidget("feature_detail_hero", "featureDetailHero", 0, "v1");
    const gallery = detailWidget("media_gallery", "featureDetailMedia", 1, "v1");
    const markup = (showTour: boolean) =>
      renderDetail("en", {
        widgets: [
          {
            ...hero,
            contentEn: { ...asObject(hero.contentEn), tourLabel: "Try the workflow" },
            config: {
              ...asObject(hero.config),
              featureDetail: {
                showTour,
                showBreadcrumb: false,
                tourDestination: { externalLinkKey: "free_trial" }
              }
            }
          },
          gallery
        ]
      });
    expect(markup(false)).not.toContain("feature-detail-breadcrumb");
    expect(markup(false)).not.toContain("feature-detail-hero__tour-link");
    expect(markup(true)).toContain("Try the workflow");
    expect(markup(true)).toMatch(
      /feature-detail-hero__tour-link[^>]+href="https:\/\/example.test\/free-trial"/
    );
  });

  it("does not reserve a caption for a media-only gallery item", () => {
    const gallery = detailWidget("media_gallery", "featureDetailMedia", 0);
    const markup = renderDetail("en", {
      widgets: [
        {
          ...gallery,
          contentEn: {
            ...asObject(gallery.contentEn),
            mediaItems: [{ id: "media-1", mediaId: "media-1" }]
          }
        }
      ]
    });
    expect(markup).toContain('data-media-only="true"');
    expect(markup).toContain("media-1.png");
    expect(markup).not.toContain("feature-detail-media-card__copy");
  });

  it("only paints the trail on enabled cards", () => {
    const grid = detailWidget("problem_solved", "featureDetailProblem", 0);
    const item = { title: "Task", description: "Summary", iconKey: "layers" };
    const markup = renderDetail("en", {
      widgets: [
        {
          ...grid,
          contentEn: {
            ...asObject(grid.contentEn),
            problems: [
              { ...item, id: "first", showBorderGlow: false },
              { ...item, id: "second" }
            ]
          }
        }
      ]
    });
    expect(markup.match(/class="running-border"/g)).toHaveLength(1);
  });

  it("keeps all V3 tour media visible in the server-rendered fallback", () => {
    const tour = renderDetail("en", { layout: "v3" });
    expect(tour).toContain('data-enhanced="false"');
    expect(tour.match(/class="feature-detail-media-card"/g)).toHaveLength(3);
    expect(tour).not.toContain('role="tablist"');
    expect(tour).not.toContain('class="feature-detail-hero__media"');
  });

  it("renders the complete seven-section composition in initial HTML", () => {
    const markup = renderDetail("en");
    expect(markup.match(/class="section-shell feature-detail-section/g)).toHaveLength(7);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup.match(/class="feature-detail-problem-card"/g)).toHaveLength(5);
    expect(markup.match(/class="feature-detail-process-step"/g)).toHaveLength(5);
    expect(markup.match(/class="feature-detail-benefit-card"/g)).toHaveLength(6);
    expect(markup.match(/class="feature-detail-team-card"/g)).toHaveLength(6);
    expect(markup.match(/class="feature-detail-media-card"/g)).toHaveLength(3);
    expect(markup.match(/class="feature-detail-related-card"/g)).toHaveLength(4);
    for (const [, preset] of widgetPairs)
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    expect(markup).toContain("English content");
    expect(markup).toContain("Task &amp; Project Management");
    expect(markup).toContain("Explore all features");
  });

  it("renders localized breadcrumbs, copy, and routes for Arabic", () => {
    const markup = renderDetail("ar");
    expect(markup).toContain('dir="rtl"');
    expect(markup).toContain("محتوى عربي");
    expect(markup).toContain("المميزات");
    expect(markup).toContain("إدارة المشاريع والمهام");
    expect(markup).toContain('href="/features/related-1"');
    expect(markup).not.toContain("English content");
  });

  it("uses one feature image by default and replaces it when an override is available", () => {
    const collections = {
      ...baseCollections,
      features: [
        ...relatedFeatures,
        { ...relatedFeatures[0]!, pageId: "feature-page", imageMediaId: "media-1" }
      ]
    };
    const hero = (files: PublicMedia[]) =>
      renderDetail("en", { bootstrap: { ...bootstrap, media: files }, collections })
        .split('data-widget-preset="featureDetailHero"')[1]
        ?.split("</section>")[0];
    const fallback = hero(media.slice(1));
    expect(fallback).toContain("media-1.png");
    expect(fallback?.match(/<img /g)).toHaveLength(1);
    const selected = hero([{ ...media[0]!, width: 2600 }, ...media.slice(1)]);
    expect(selected).toContain("hero-media.png");
    expect(selected).not.toContain("media-1.png");
    expect(selected?.match(/<img /g)).toHaveLength(1);
  });

  it("renders captioned gallery videos without preloading or autoplay", () => {
    const files: PublicMedia[] = [
      ...media,
      {
        ...media[0]!,
        id: "media-3",
        mimeType: "video/mp4",
        url: "https://cdn.example.test/media-3.mp4"
      }
    ];
    const markup = renderDetail("en", { bootstrap: { ...bootstrap, media: files } });
    const video = markup.match(/<video[^>]+>/)?.[0];
    expect(video).toContain("media-3.mp4");
    expect(video).toContain("controls");
    expect(video).toContain('preload="none"');
    expect(video).not.toContain("autoPlay");
  });

  it("keeps media cards static without destinations and omits unsafe CTA fallbacks", () => {
    const withoutDestinations = renderDetail("en", {
      bootstrap: { ...bootstrap, externalLinks: [], routeCatalogue: [] }
    });
    expect(withoutDestinations).not.toContain('href="#"');
    expect(withoutDestinations).not.toContain("Start free trial</a>");
    expect(withoutDestinations).not.toContain("Open feature</a>");
    expect(withoutDestinations.match(/class="feature-detail-media-card"/g)).toHaveLength(3);
    expect(withoutDestinations).not.toContain('data-media-id="media-3"');
  });

  it.each(["ar", "en"] as const)(
    "keeps all seven template sections editable in %s before related features are selected",
    (language) => {
      const markup = renderDetail(language, {
        collections: { ...baseCollections, features: [] },
        layout: "v3",
        preview: true
      });
      expect(markup.match(/feature-detail-section--v3/g)).toHaveLength(7);
      expect(markup).toContain(
        language === "ar" ? "اختر أربع خصائص" : "Choose four published features"
      );
      expect(markup).not.toContain('class="feature-detail-related-card"');
    }
  );

  it("filters missing related pages and suppresses the section when none remain", () => {
    const partial = renderDetail("en", {
      collections: { ...baseCollections, features: relatedFeatures.slice(0, 2) }
    });
    expect(partial.match(/class="feature-detail-related-card"/g)).toHaveLength(2);

    const empty = renderDetail("en", {
      collections: { ...baseCollections, features: [] }
    });
    expect(empty).not.toContain('data-widget-preset="featureDetailRelated"');
    expect(empty).not.toContain("Features that work together");
  });
});
