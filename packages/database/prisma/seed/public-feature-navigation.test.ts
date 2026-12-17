import { describe, expect, it } from "vitest";

import { publicFeatureDetailSeeds } from "./public-feature-details.ts";
import {
  buildPublicFeatureNavigationSeeds,
  buildPublicFeaturesNavigationMetadata
} from "./public-feature-navigation.ts";

const pages = new Map(
  publicFeatureDetailSeeds.map((seed, ordering) => [
    seed.pageKey,
    {
      id: `page-${ordering + 1}`,
      slugAr: seed.slugAr,
      slugEn: seed.slugEn,
      titleAr: seed.titleAr,
      titleEn: seed.titleEn
    }
  ])
);

describe("public Feature navigation seed", () => {
  it("builds twelve ordered bilingual Page-linked mega-menu children", () => {
    const seeds = buildPublicFeatureNavigationSeeds(pages);

    expect(seeds).toHaveLength(12);
    expect(seeds.map((seed) => seed.ordering)).toEqual([...Array(12).keys()]);
    expect(seeds.map((seed) => seed.pageId)).toEqual(
      publicFeatureDetailSeeds.map((_, index) => `page-${index + 1}`)
    );
    expect(seeds.map((seed) => seed.labelEn)).toEqual(
      publicFeatureDetailSeeds.map((seed) => seed.titleEn)
    );
    expect(seeds.every((seed) => /[\u0600-\u06ff]/.test(seed.labelAr))).toBe(true);
    expect(seeds.every((seed) => seed.metadata.presentation === "compact")).toBe(true);
    expect(JSON.stringify(seeds)).not.toMatch(/TBD|Smart Dashboards|Task Execution Tracking/);
  });

  it("retains the featured panel while enforcing a two-column mega menu", () => {
    expect(buildPublicFeaturesNavigationMetadata("featured-media")).toEqual({
      columns: 2,
      featuredMediaId: "featured-media",
      presentation: "megaMenu",
      version: 1
    });
    expect(buildPublicFeaturesNavigationMetadata()).toEqual({
      columns: 2,
      presentation: "megaMenu",
      version: 1
    });
  });

  it("fails closed when a canonical Feature Page is unavailable", () => {
    expect(() => buildPublicFeatureNavigationSeeds(new Map())).toThrow(
      "Missing Feature navigation Page"
    );
  });
});
