import { describe, expect, it } from "vitest";

import {
  buildPublicAboutSeed,
  publicAboutDefaultWidgetKeys,
  publicAboutSeo,
  publicAboutWidgetKeys
} from "./public-about.ts";

const media = {
  "about-product-dashboard": "media-dashboard",
  "about-section-icon": "media-brand"
};

describe("buildPublicAboutSeed", () => {
  it("provides independently authored bilingual SEO metadata", () => {
    expect(publicAboutSeo.metaTitleAr).toMatch(/[\u0600-\u06ff]/);
    expect(publicAboutSeo.metaTitleEn).toContain("About Taskedin");
    expect(publicAboutSeo.metaDescriptionAr).not.toBe(publicAboutSeo.metaDescriptionEn);
  });

  it("builds the exact ten-section Figma composition", () => {
    const widgets = buildPublicAboutSeed(media);

    expect(widgets).toHaveLength(10);
    expect(widgets.map((widget) => widget.key)).toEqual(publicAboutDefaultWidgetKeys);
    expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(widgets.map((widget) => widget.config.presentation.preset)).toEqual([
      "aboutHero",
      "aboutReasons",
      "aboutOriginTimeline",
      "aboutStory",
      "aboutPrinciples",
      "mediaSplit",
      "aboutCapabilities",
      "aboutResults",
      "aboutBrands",
      "aboutCta"
    ]);
  });

  it("uses only approved existing widget keys and keeps every section bilingual", () => {
    const widgets = buildPublicAboutSeed(media);

    expect(new Set(widgets.map((widget) => widget.key))).toEqual(new Set(publicAboutWidgetKeys));
    for (const widget of widgets) {
      expect(widget.status).toBe("ACTIVE");
      expect(Object.keys(widget.contentAr).length).toBeGreaterThan(0);
      expect(Object.keys(widget.contentEn).length).toBeGreaterThan(0);
      expect(widget.config.localPlaceholder).toBe(true);
    }
  });

  it("does not seed unapproved numerical, brand, or commercial claims", () => {
    const serialized = JSON.stringify(buildPublicAboutSeed(media));

    for (const claim of [
      "10,000+",
      "98%",
      "5M+",
      "40%",
      "Free Forever",
      "No Credit Card",
      "BRAND co."
    ]) {
      expect(serialized).not.toContain(claim);
    }
    expect(serialized).not.toContain("TBD");
    expect(serialized).toContain("Overdue tasks");
  });

  it("seeds centered card actions, five project steps, complete slides and badge icons", () => {
    const sections = buildPublicAboutSeed({
      ...media,
      ...Object.fromEntries(
        Array.from({ length: 8 }, (_, i) => ["home-showcase-card-" + (i + 1), "slide-" + (i + 1)])
      )
    });
    const section = (preset: string) =>
      sections.find((it) => it.config.presentation.preset === preset)!;
    for (const locale of ["contentAr", "contentEn"] as const) {
      expect(section("aboutReasons")[locale].cards_grid).toHaveLength(6);
    }
    expect(section("aboutReasons").config.primaryCtaLink).toBe("/features");
    expect(section("aboutPrinciples").config.primaryCtaLink).toBe("/pricing");
    for (const locale of ["contentAr", "contentEn"] as const) {
      expect(section("aboutReasons")[locale].primaryCtaLabel).toBeTruthy();
      expect(section("aboutPrinciples")[locale].primaryCtaLabel).toBeTruthy();
      expect(section("aboutStory")[locale].steps).toHaveLength(5);
      expect(section("aboutCta")[locale].badges).toEqual(
        expect.arrayContaining([expect.objectContaining({ iconKey: "calendar-check" })])
      );
      expect(JSON.stringify(section("aboutPrinciples")[locale])).not.toContain("iconMediaId");
      const slides = section("aboutCapabilities")[locale].cards_grid as Record<string, unknown>[];
      expect(slides).toHaveLength(8);
      for (const item of slides) {
        for (const key of ["mediaId", "title", "description", "heading", "ctaLabel"])
          expect(item[key]).toBeTruthy();
      }
    }
  });

  it("keeps shared item identifiers aligned between Arabic and English", () => {
    const widgets = buildPublicAboutSeed(media);
    for (const widget of widgets) {
      for (const key of ["cards_grid", "steps", "bullets", "logos", "badges"] as const) {
        const ar = Array.isArray(widget.contentAr[key]) ? widget.contentAr[key] : [];
        const en = Array.isArray(widget.contentEn[key]) ? widget.contentEn[key] : [];
        expect(ar.map((item) => (item as { id?: string }).id)).toEqual(
          en.map((item) => (item as { id?: string }).id)
        );
      }
    }
  });

  it("seeds nine bilingual timeline milestones with visibly provisional dates", () => {
    const timeline = buildPublicAboutSeed(media).find(
      (widget) => widget.config.presentation.preset === "aboutOriginTimeline"
    );
    const stepsEn = timeline?.contentEn.steps as Array<{
      dateLabel?: string;
      id?: string;
    }>;
    const stepsAr = timeline?.contentAr.steps as Array<{
      dateLabel?: string;
      id?: string;
    }>;

    expect(stepsEn).toHaveLength(9);
    expect(stepsAr).toHaveLength(9);
    expect(stepsEn.map(({ id }) => id)).toEqual(stepsAr.map(({ id }) => id));
    expect(stepsEn.every(({ dateLabel }) => /20\d{2}.*DEMO DATE/.test(dateLabel ?? ""))).toBe(true);
    expect(stepsAr.every(({ dateLabel }) => /20\d{2}.*تاريخ تجريبي/.test(dateLabel ?? ""))).toBe(
      true
    );
  });

  it("presents the nine milestones as a Taskedin app workflow", () => {
    const timeline = buildPublicAboutSeed(media).find(
      (widget) => widget.config.presentation.preset === "aboutOriginTimeline"
    );
    const stepsEn = timeline?.contentEn.steps as Array<{ label?: string; title?: string }>;
    const stepsAr = timeline?.contentAr.steps as Array<{ label?: string; title?: string }>;

    expect(timeline?.contentEn.eyebrow).toBe("THE TASKEDIN APP JOURNEY");
    expect(timeline?.contentAr.eyebrow).toBe("رحلة تطبيق Taskedin");
    expect(stepsEn.map(({ label }) => label)).toEqual([
      "01 · ONE OPERATIONAL VIEW",
      "02 · ARABIC-FIRST WORKSPACE",
      "03 · ACCOUNTABLE TASKS",
      "04 · CONNECTED PROJECTS",
      "05 · MEETINGS TO ACTION",
      "06 · TEAM PERFORMANCE",
      "07 · FILES & UPDATES",
      "08 · DASHBOARDS & REPORTS",
      "09 · CONNECTED OPERATIONS"
    ]);
    expect(stepsAr.map(({ label }) => label)).toEqual([
      "01 · رؤية تشغيلية واحدة",
      "02 · مساحة عمل عربية أولاً",
      "03 · مهام بمسؤولية واضحة",
      "04 · مشاريع مترابطة",
      "05 · من الاجتماعات إلى التنفيذ",
      "06 · أداء الفريق",
      "07 · الملفات والتحديثات",
      "08 · لوحات وتقارير",
      "09 · تشغيل مترابط"
    ]);
    expect(stepsEn[0]?.title).toContain("Taskedin");
    expect(stepsAr[0]?.title).toContain("Taskedin");
  });

  it("fails fast when required local design media is unavailable", () => {
    expect(() => buildPublicAboutSeed({})).toThrow(/dashboard and brand-mark media roles/i);
  });
});
