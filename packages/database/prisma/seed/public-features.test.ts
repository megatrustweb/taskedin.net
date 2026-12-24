import { describe, expect, it } from "vitest";

import { publicFeatureIconKeySchema } from "../../../shared-types-validation/src/public-feature.ts";
import {
  buildPublicFeaturesIndexSeed,
  isLegacyFeaturesIndexComposition,
  publicFeatureCategorySeeds,
  publicFeatureCtaLabels,
  publicFeaturePageSeeds,
  publicFeaturesIndexWidgetKeys,
  publicFeaturesSeo
} from "./public-features.ts";

const categoryIds = new Map(
  publicFeatureCategorySeeds.map((category) => [category.key, `category-${category.key}`])
);

describe("public Features seed", () => {
  it("defines the exact twelve-page approved catalogue with valid icons and unique routes", () => {
    expect(publicFeaturePageSeeds).toHaveLength(12);
    expect(new Set(publicFeaturePageSeeds.map((feature) => feature.slugEn)).size).toBe(12);
    expect(publicFeaturePageSeeds.map((feature) => feature.titleEn)).toEqual([
      "Task & Project Management",
      "Checklists & Recurring Work",
      "Goals & Responsibilities",
      "Meetings & Decisions",
      "Comments, Files & Activity Updates",
      "Custom Workspaces",
      "Workload & Capacity Planning",
      "Time Tracking",
      "Dashboards & Detailed Reports",
      "Team Performance",
      "Roles & Permissions",
      "Arabic-First Bilingual Experience"
    ]);
    for (const feature of publicFeaturePageSeeds) {
      expect(feature.titleAr).toMatch(/[\u0600-\u06ff]/);
      expect(feature.summaryAr).toMatch(/[\u0600-\u06ff]/);
      expect(feature.summaryAr).not.toBe(feature.summaryEn);
      expect(publicFeatureIconKeySchema.parse(feature.iconKey)).toBe(feature.iconKey);
      expect(feature.slugAr).toBe(feature.slugEn);
      expect(JSON.stringify(feature)).not.toContain("TBD");
    }
  });

  it("removes legacy and unapproved catalogue routes", () => {
    const routes = publicFeaturePageSeeds.map((feature) => feature.slugEn);
    expect(routes).not.toEqual(
      expect.arrayContaining([
        "business-management",
        "custom-interface",
        "data-safety-documentation",
        "self-hosting",
        "task-execution-tracking",
        "meeting-minutes",
        "smart-dashboards",
        "knowledge-base",
        "approvals"
      ])
    );
    expect(routes).toContain("time-tracking");
  });

  it("defines the bilingual per-record CTA labels from the current shared listing label", () => {
    expect(publicFeatureCtaLabels).toEqual({ ar: "اعرف المزيد", en: "Learn More" });
  });

  it("builds the hero, filterable grid, and CTA composition", () => {
    const widgets = buildPublicFeaturesIndexSeed(
      categoryIds,
      "features-board-media",
      "devices-media"
    );
    expect(widgets.map((widget) => widget.key)).toEqual(publicFeaturesIndexWidgetKeys);
    expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3, 4]);
    expect(
      widgets.map((widget) => (widget.config.presentation as { preset: string }).preset)
    ).toEqual([
      "featuresIndexHero",
      "featuresIndexGrid",
      "aboutStory",
      "storeDownload",
      "featuresIndex"
    ]);
    expect(widgets[0]?.contentEn.title).toContain("[manage work /");
    expect(widgets[0]?.contentAr.title).toContain("[لإدارة العمل /");
    expect(widgets[2]?.contentAr.steps).toHaveLength(3);
    expect(widgets[3]?.config.mediaId).toBe("devices-media");
    expect(widgets[0]?.config.mediaId).toBe("features-board-media");
    expect(widgets[1]?.config.presentation).toMatchObject({ alignment: "center" });
    for (const content of [widgets[1]?.contentEn, widgets[1]?.contentAr]) {
      expect(content?.title).toBeUndefined();
      expect(content?.description).toBeUndefined();
    }
  });

  it("offers filters for all seven catalogue categories", () => {
    const listing = buildPublicFeaturesIndexSeed(categoryIds)[1];
    const filters = listing?.config.filterCategoryIds as string[];
    expect(filters).toHaveLength(7);
    expect(filters).toContain("category-administration");
    expect(publicFeaturePageSeeds.some((feature) => feature.categoryKey === "administration")).toBe(
      true
    );
  });

  it("provides independently authored bilingual SEO", () => {
    expect(publicFeaturesSeo.metaTitleAr).toMatch(/[\u0600-\u06ff]/);
    expect(publicFeaturesSeo.metaTitleEn).toContain("Taskedin Features");
    expect(publicFeaturesSeo.metaDescriptionAr).not.toBe(publicFeaturesSeo.metaDescriptionEn);
  });

  it("only replaces an empty or legacy two-widget placeholder composition", () => {
    expect(isLegacyFeaturesIndexComposition([])).toBe(true);
    expect(
      isLegacyFeaturesIndexComposition([
        { key: "inner_hero", config: { showBreadcrumbs: true } },
        { key: "feature_listing", config: { localPlaceholder: true } }
      ])
    ).toBe(true);
    expect(
      isLegacyFeaturesIndexComposition([
        { key: "inner_hero", config: { showBreadcrumbs: true } },
        { key: "feature_listing", config: {} }
      ])
    ).toBe(false);
    expect(
      isLegacyFeaturesIndexComposition([
        {
          key: "inner_hero",
          config: { presentation: { preset: "featuresIndexHero" } }
        },
        { key: "feature_listing", config: {} },
        { key: "cta_banner", config: {} }
      ])
    ).toBe(false);
  });
});
