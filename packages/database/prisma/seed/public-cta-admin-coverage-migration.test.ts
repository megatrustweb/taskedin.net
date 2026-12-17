import { describe, expect, it } from "vitest";

import { upgradePublicHeaderDefaults } from "./public-home.ts";
import {
  upgradeCollectionCtaLabels,
  upgradePublicCtaSeed,
  upgradePublicCtaWidget,
  type CollectionCtaSeedSignature,
  type CollectionCtaState,
  type PublicCtaSeedObject
} from "./public-cta-admin-coverage-migration.ts";

const collectionSeeds = [
  {
    kind: "Feature",
    seed: {
      ctaLabelAr: "اعرف المزيد",
      ctaLabelEn: "Learn More",
      id: "features/custom-workspaces",
      ordering: 0,
      titleAr: "مساحات عمل مخصصة",
      titleEn: "Custom Workspaces"
    }
  },
  {
    kind: "Blog",
    seed: {
      ctaLabelAr: "اقرأ المقال",
      ctaLabelEn: "Read article",
      id: "blogs/local-validation-readiness",
      ordering: 0,
      titleAr: "كيف تتعاون غرف الأخبار على القصص العاجلة عبر المناطق الزمنية",
      titleEn: "How newsrooms collaborate on breaking stories across timezones"
    }
  },
  {
    kind: "Onboarding",
    seed: {
      ctaLabelAr: "شاهد الدرس",
      ctaLabelEn: "Watch Tutorial",
      id: "onboarding-featured-introduction",
      ordering: 0,
      titleAr: "مقدمة إلى Taskedin",
      titleEn: "Introduction to Taskedin"
    }
  }
] as const satisfies ReadonlyArray<{
  kind: string;
  seed: CollectionCtaSeedSignature;
}>;

function legacyCollection(seed: CollectionCtaSeedSignature): CollectionCtaState {
  return { ...seed, ctaLabelAr: null, ctaLabelEn: null };
}

describe("public CTA Admin coverage seed upgrades", () => {
  it.each(collectionSeeds)("backfills only untouched $kind CTA labels", ({ seed }) => {
    expect(upgradeCollectionCtaLabels(legacyCollection(seed), seed)).toEqual({
      ctaLabelAr: seed.ctaLabelAr,
      ctaLabelEn: seed.ctaLabelEn
    });
    expect(
      upgradeCollectionCtaLabels(
        { ...legacyCollection(seed), ctaLabelAr: "مخصص", ctaLabelEn: "Custom" },
        seed
      )
    ).toBeNull();
  });

  it.each(["id", "ordering", "titleAr", "titleEn"] as const)(
    "rejects a collection signature with changed %s",
    (field) => {
      const seed = collectionSeeds[0]!.seed;
      const current = legacyCollection(seed);
      const changed: CollectionCtaState = {
        ...current,
        [field]: field === "ordering" ? current.ordering + 1 : `${current[field]} customized`
      };

      expect(upgradeCollectionCtaLabels(changed, seed)).toBeNull();
    }
  );

  it("upgrades an exact repeated-item signature and is idempotent", () => {
    const knownSeed = {
      legacy: {
        id: "task-management",
        ordering: 0,
        title: "Task Management",
        link: "/features"
      },
      upgraded: {
        id: "task-management",
        ordering: 0,
        title: "Task Management",
        ctaLabel: "Explore feature",
        link: "/features"
      }
    };

    const once = upgradePublicCtaSeed(knownSeed.legacy, knownSeed);
    expect(once).toEqual(knownSeed.upgraded);
    expect(upgradePublicCtaSeed(once ?? knownSeed.legacy, knownSeed)).toBeNull();
  });

  it.each([
    ["label", { ctaLabel: "Custom" }],
    ["destination", { link: "/pricing" }],
    ["ID", { id: "custom-card" }],
    ["ordering", { ordering: 1 }]
  ])("does not upgrade a repeated item with changed %s", (_name, change) => {
    const knownSeed = {
      legacy: {
        id: "task-management",
        ordering: 0,
        title: "Task Management",
        link: "/features"
      },
      upgraded: {
        id: "task-management",
        ordering: 0,
        title: "Task Management",
        ctaLabel: "Explore feature",
        link: "/features"
      }
    };

    expect(upgradePublicCtaSeed({ ...knownSeed.legacy, ...change }, knownSeed)).toBeNull();
  });

  it("adds repeated-item label and destination fields only at their exact array positions", () => {
    const desired = {
      key: "cards_grid",
      ordering: 1,
      contentAr: {
        cards_grid: [
          { ctaLabel: "استكشف الميزة", id: "first", link: "/features", title: "الأولى" },
          { ctaLabel: "استكشف الميزة", id: "second", link: "/features", title: "الثانية" }
        ]
      },
      contentEn: {
        cards_grid: [
          { ctaLabel: "Explore feature", id: "first", link: "/features", title: "First" },
          { ctaLabel: "Explore feature", id: "second", link: "/features", title: "Second" }
        ]
      },
      config: { presentation: { preset: "showcaseSlider" } }
    };
    const withoutCtaLabel = (item: PublicCtaSeedObject) => {
      const legacyItem = { ...item };
      delete legacyItem.ctaLabel;
      return legacyItem;
    };
    const legacy = {
      ...desired,
      contentAr: {
        cards_grid: desired.contentAr.cards_grid.map(withoutCtaLabel)
      },
      contentEn: {
        cards_grid: desired.contentEn.cards_grid.map(withoutCtaLabel)
      }
    };

    const once = upgradePublicCtaWidget(legacy, desired);
    expect(once.changed).toBe(true);
    expect(once.contentEn.cards_grid).toEqual(desired.contentEn.cards_grid);
    expect(upgradePublicCtaWidget(once, desired).changed).toBe(false);

    const reordered = {
      ...legacy,
      contentEn: { cards_grid: [...legacy.contentEn.cards_grid].reverse() }
    };
    const protectedResult = upgradePublicCtaWidget(reordered, desired);
    expect(protectedResult.changed).toBe(true);
    expect(protectedResult.contentEn.cards_grid).toEqual(reordered.contentEn.cards_grid);
  });

  it("keeps the exact header default upgrade idempotent and preserves custom labels", () => {
    const legacyHeader = {
      version: 1 as const,
      mode: "light" as const,
      bannerText: { ar: "رسالة", en: "Message" },
      actions: [
        {
          id: "header-free-trial",
          label: { ar: "ابدأ التجربة المجانية", en: "Start Free Trial" },
          externalLinkKey: "free_trial",
          emphasis: "primary" as const,
          visibility: { ar: true, en: true }
        }
      ]
    };
    const once = upgradePublicHeaderDefaults(legacyHeader);

    expect(once?.actions[0]?.label).toEqual({ ar: "تجربة مجانية", en: "Free Trial" });
    expect(upgradePublicHeaderDefaults(once)).toBeNull();
    expect(
      upgradePublicHeaderDefaults({
        ...legacyHeader,
        actions: [
          {
            ...legacyHeader.actions[0]!,
            label: { ar: "تجربة مخصصة", en: "Custom Trial" }
          }
        ]
      })
    ).toBeNull();
  });
});
