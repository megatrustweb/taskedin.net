import { describe, expect, it } from "vitest";

import {
  buildPublicFaqsSeed,
  isLegacyFaqsComposition,
  publicFaqCategorySeeds,
  publicHomeFaqColumnIds,
  publicFaqItemSeeds,
  publicFaqsSeo,
  publicFaqsWidgetKeys
} from "./public-faqs.ts";

describe("public FAQ seed", () => {
  it("defines the exact four-widget production composition", () => {
    const widgets = buildPublicFaqsSeed();
    expect(widgets.map((widget) => widget.key)).toEqual(publicFaqsWidgetKeys);
    expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3]);
  });

  it("uses the shared hero image with FAQ copy, symbols and a support action", () => {
    const [hero] = buildPublicFaqsSeed({ "contact-hero": "workspace" });
    expect(hero?.config).toMatchObject({
      mediaId: "workspace",
      secondaryCtaLink: "/contact-us",
      presentation: { preset: "contactHero" }
    });
    expect(hero?.config).not.toHaveProperty("primaryCtaLink");
    expect(hero?.contentAr.accents).toEqual(hero?.contentEn.accents);
    expect(hero?.contentEn.accents).toHaveLength(3);
    expect(hero?.contentEn).not.toHaveProperty("visualTitle");
  });

  it("provides independently authored bilingual categories and starter FAQs", () => {
    expect(publicFaqCategorySeeds).toHaveLength(8);
    expect(publicFaqItemSeeds).toHaveLength(12);
    for (const faq of publicFaqItemSeeds) {
      expect(faq.questionAr).not.toBe(faq.questionEn);
      expect(faq.answerAr).not.toBe(faq.answerEn);
    }
  });

  it("keeps public questions, metadata and block copy about the app", () => {
    const copy = [
      publicFaqsSeo,
      ...buildPublicFaqsSeed().flatMap(({ contentAr, contentEn }) => [contentAr, contentEn]),
      ...publicFaqItemSeeds.flatMap(({ questionAr, questionEn, answerAr, answerEn }) => [
        questionAr,
        questionEn,
        answerAr,
        answerEn
      ])
    ];
    expect(JSON.stringify(copy)).not.toMatch(
      /TBD|CMS|website content|نظام (?:إدارة )?المحتوى|إدارة محتوى الموقع/iu
    );
  });

  it("defines ten unique default Home FAQ selections split evenly across two columns", () => {
    expect(publicHomeFaqColumnIds.columnOneIds).toHaveLength(5);
    expect(publicHomeFaqColumnIds.columnTwoIds).toHaveLength(5);
    expect(
      new Set([...publicHomeFaqColumnIds.columnOneIds, ...publicHomeFaqColumnIds.columnTwoIds]).size
    ).toBe(10);
  });

  it("only upgrades the legacy two-widget composition", () => {
    expect(
      isLegacyFaqsComposition([
        { key: "inner_hero", config: {} },
        { key: "faq_accordion", config: { presentation: { preset: "default" } } }
      ])
    ).toBe(true);
    expect(
      isLegacyFaqsComposition(
        buildPublicFaqsSeed().map((widget) => ({
          key: widget.key,
          config: widget.config
        }))
      )
    ).toBe(false);
  });
});
