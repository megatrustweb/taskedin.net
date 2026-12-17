import {
  publicFeatureDetailContentSchemaByPreset,
  publicFeatureDetailSettingsSchemaByPreset
} from "../../../shared-types-validation/src/public-feature-detail.ts";
import { describe, expect, it } from "vitest";

import {
  buildPublicFeatureDetailWidgets,
  publicFeatureDetailSeeds,
  publicFeatureDetailWidgetKeys
} from "./public-feature-details.ts";

const mediaIds = {
  "home-hero-browser": "media-hero",
  "home-showcase-card-1": "media-one",
  "home-showcase-card-2": "media-two",
  "home-showcase-card-3": "media-three"
};
const relatedPageIds = new Map(
  publicFeatureDetailSeeds.map((seed) => [seed.key, `page-${seed.key}`])
);

describe("public Feature Detail catalogue", () => {
  it("matches the approved ordered catalogue metadata exactly", () => {
    expect(
      publicFeatureDetailSeeds.map(({ categoryKey, key, titleAr, titleEn }) => ({
        categoryKey,
        key,
        titleAr,
        titleEn
      }))
    ).toEqual([
      {
        categoryKey: "task-management",
        key: "project-task-management",
        titleAr: "إدارة المهام والمشاريع",
        titleEn: "Task & Project Management"
      },
      {
        categoryKey: "task-management",
        key: "task-checklists-recurring-tasks",
        titleAr: "قوائم التحقق والعمل المتكرر",
        titleEn: "Checklists & Recurring Work"
      },
      {
        categoryKey: "task-management",
        key: "goals-responsibilities",
        titleAr: "الأهداف والمسؤوليات",
        titleEn: "Goals & Responsibilities"
      },
      {
        categoryKey: "meetings",
        key: "meetings-decisions",
        titleAr: "الاجتماعات والقرارات",
        titleEn: "Meetings & Decisions"
      },
      {
        categoryKey: "communication",
        key: "comments-files-updates",
        titleAr: "التعليقات والملفات وتحديثات النشاط",
        titleEn: "Comments, Files & Activity Updates"
      },
      {
        categoryKey: "projects-workspaces",
        key: "custom-workspaces",
        titleAr: "مساحات العمل المخصصة",
        titleEn: "Custom Workspaces"
      },
      {
        categoryKey: "team-performance",
        key: "workload-view",
        titleAr: "تخطيط أعباء العمل والطاقة الاستيعابية",
        titleEn: "Workload & Capacity Planning"
      },
      {
        categoryKey: "task-management",
        key: "time-tracking",
        titleAr: "تتبع الوقت",
        titleEn: "Time Tracking"
      },
      {
        categoryKey: "reports-dashboards",
        key: "detailed-reports",
        titleAr: "لوحات المتابعة والتقارير التفصيلية",
        titleEn: "Dashboards & Detailed Reports"
      },
      {
        categoryKey: "team-performance",
        key: "team-performance-tracking",
        titleAr: "أداء الفريق",
        titleEn: "Team Performance"
      },
      {
        categoryKey: "administration",
        key: "roles-permissions",
        titleAr: "الأدوار والصلاحيات",
        titleEn: "Roles & Permissions"
      },
      {
        categoryKey: "administration",
        key: "arabic-first-bilingual-support",
        titleAr: "تجربة ثنائية اللغة مصممة للعربية أولاً",
        titleEn: "Arabic-First Bilingual Experience"
      }
    ]);
  });

  it("provides complete independent bilingual narratives and unique SEO", () => {
    expect(publicFeatureDetailSeeds).toHaveLength(12);
    expect(new Set(publicFeatureDetailSeeds.map((seed) => seed.key)).size).toBe(12);
    expect(new Set(publicFeatureDetailSeeds.map((seed) => seed.seo.metaTitleEn)).size).toBe(12);
    expect(new Set(publicFeatureDetailSeeds.map((seed) => seed.seo.metaTitleAr)).size).toBe(12);

    for (const seed of publicFeatureDetailSeeds) {
      expect(seed.titleAr).toMatch(/[\u0600-\u06ff]/);
      expect(seed.summaryAr).not.toBe(seed.summaryEn);
      expect(seed.seo.metaDescriptionAr).not.toBe(seed.seo.metaDescriptionEn);
      expect(JSON.stringify(seed)).not.toMatch(/TBD|self-host/i);
      expect(seed.relatedFeatureKeys).toHaveLength(4);
      expect(new Set(seed.relatedFeatureKeys).size).toBe(4);
      expect(seed.relatedFeatureKeys).not.toContain(seed.key);
    }
  });

  it("builds seven schema-valid widgets with every exact item count", () => {
    expect(publicFeatureDetailWidgetKeys).toEqual([
      "feature_detail_hero",
      "problem_solved",
      "how_it_works",
      "benefits",
      "media_gallery",
      "feature_listing",
      "cta_banner"
    ]);

    for (const seed of publicFeatureDetailSeeds) {
      const widgets = buildPublicFeatureDetailWidgets(seed, mediaIds, relatedPageIds);
      expect(widgets.map((widget) => widget.key)).toEqual(publicFeatureDetailWidgetKeys);
      expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3, 4, 5, 6]);
      expect(widgets.every((widget) => widget.status === "ACTIVE")).toBe(true);

      for (const widget of widgets) {
        const preset = (
          widget.config.presentation as {
            preset: keyof typeof publicFeatureDetailContentSchemaByPreset;
          }
        ).preset;
        expect(
          publicFeatureDetailContentSchemaByPreset[preset].safeParse(widget.contentEn).success
        ).toBe(true);
        expect(
          publicFeatureDetailContentSchemaByPreset[preset].safeParse(widget.contentAr).success
        ).toBe(true);
        expect(
          publicFeatureDetailSettingsSchemaByPreset[preset].safeParse(widget.config.featureDetail)
            .success
        ).toBe(true);
      }

      expect(widgets[0]?.contentEn.trustItems as unknown[]).toHaveLength(3);
      expect(widgets[1]?.contentEn.problems as unknown[]).toHaveLength(5);
      expect(widgets[2]?.contentEn.steps as unknown[]).toHaveLength(5);
      expect(widgets[3]?.contentEn.benefits as unknown[]).toHaveLength(6);
      expect(widgets[3]?.contentEn.teamUseCases as unknown[]).toHaveLength(6);
      expect(widgets[4]?.contentEn.mediaItems as unknown[]).toHaveLength(3);
      expect(
        (widgets[5]?.config.featureDetail as { relatedFeaturePageIds: string[] })
          .relatedFeaturePageIds
      ).toHaveLength(4);
      expect(widgets[6]?.contentEn.trustItems as unknown[]).toHaveLength(3);
    }
  });

  it("uses distinct authored section and card narratives in both locales", () => {
    for (const seed of publicFeatureDetailSeeds) {
      const widgets = buildPublicFeatureDetailWidgets(seed, mediaIds, relatedPageIds);

      expect(widgets[0]?.contentEn.description).toBe(seed.heroDescription.en);
      expect(widgets[0]?.contentAr.description).toBe(seed.heroDescription.ar);

      for (const language of ["contentEn", "contentAr"] as const) {
        const sectionDescriptions = widgets.map((widget) => String(widget[language].description));
        expect(new Set(sectionDescriptions)).toHaveLength(7);

        const itemDescriptions = widgets.flatMap((widget) => {
          const content = widget[language];
          return ["problems", "steps", "benefits", "teamUseCases", "mediaItems"].flatMap((key) =>
            Array.isArray(content[key])
              ? (content[key] as Array<{ description?: unknown }>).map((item) =>
                  String(item.description)
                )
              : []
          );
        });
        expect(itemDescriptions).toHaveLength(25);
        expect(new Set(itemDescriptions)).toHaveLength(25);
        expect(itemDescriptions.join("\n")).not.toMatch(
          /with shared context and a traceable next step|مع سياق مشترك ومسؤولية قابلة للمتابعة/
        );
      }
    }
  });

  it("fails closed when required media or related Page IDs are unavailable", () => {
    const seed = publicFeatureDetailSeeds[0]!;
    expect(() => buildPublicFeatureDetailWidgets(seed, {}, relatedPageIds)).toThrow(
      "Missing Feature Detail media"
    );
    expect(() => buildPublicFeatureDetailWidgets(seed, mediaIds, new Map())).toThrow(
      "Missing related Feature Page"
    );
  });
});
