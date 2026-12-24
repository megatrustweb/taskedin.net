import { describe, expect, it, vi } from "vitest";

import {
  CUSTOM_CODE_BLOCK_KEY,
  CUSTOM_CODE_PRESET,
  CUSTOM_CODE_RENDERER_KEY,
  defaultCustomCodeConfig
} from "../../../../shared-types-validation/src/custom-code.ts";
import {
  blockMetadata,
  blockFamilies,
  getBlockMetadata
} from "../../../../shared-types-validation/src/block-metadata.ts";
import { blockCatalog } from "./block-catalog.ts";
import { rendererKeys, syncRendererCatalog } from "./templates.ts";

describe("block catalogue", () => {
  it("registers every approved semantic block exactly once", () => {
    expect(blockCatalog).toHaveLength(68);
    expect(new Set(blockCatalog.map((item) => item.key)).size).toBe(68);
    expect(blockCatalog.some((block) => block.key === "faq.inner_hero.faqsHero")).toBe(false);
    expect(
      blockCatalog.filter((item) => item.key === "home.cards_grid.featuresWheelV2")
    ).toHaveLength(1);
    expect(blockCatalog.some((item) => item.key === "home.cards_grid.featuresWheelV3")).toBe(false);
  });

  it("keeps all names compact, unique, classified, described and searchable by old names", () => {
    expect(Object.keys(blockMetadata).sort()).toEqual(
      blockCatalog.map((block) => block.key).sort()
    );
    expect(getBlockMetadata("__proto__")).toBeUndefined();
    for (const field of ["nameAr", "nameEn"] as const) {
      expect(new Set(blockCatalog.map((block) => block[field])).size).toBe(blockCatalog.length);
      expect(blockCatalog.every((block) => block[field].length <= 24)).toBe(true);
    }
    for (const block of blockCatalog) {
      const meta = getBlockMetadata(block.key)!;
      expect(Object.hasOwn(blockFamilies, meta.family)).toBe(true);
      expect(
        block.descriptionAr && block.descriptionEn && meta.previousEn && meta.previousAr
      ).toBeTruthy();
    }
    expect(
      blockCatalog.filter((block) => block.purpose === "BLOG_INDEX").map((block) => block.preset)
    ).toEqual(["blogsIndexHero", "blogsFeatured", "blogsIndex", "blogsIndexCta"]);
  });

  it("registers exactly one explicit global custom-code identity", () => {
    const matches = blockCatalog.filter((item) => item.rendererKey === CUSTOM_CODE_RENDERER_KEY);

    expect(matches).toMatchObject([
      {
        key: CUSTOM_CODE_BLOCK_KEY,
        purpose: null,
        rendererKey: CUSTOM_CODE_RENDERER_KEY,
        preset: CUSTOM_CODE_PRESET,
        nameEn: "Code Embed",
        nameAr: "كود معزول",
        category: "custom",
        styleKey: CUSTOM_CODE_PRESET,
        catalogRevision: 1,
        schemaVersion: 1
      }
    ]);
    expect(
      blockCatalog.some(
        (item) => item.key !== CUSTOM_CODE_BLOCK_KEY && item.key.endsWith(".custom_code.sandboxed")
      )
    ).toBe(false);
  });

  it("keeps the approved style-specific identities and bilingual names", () => {
    expect(
      blockCatalog.find((item) => item.key === "home.cards_grid.featuresWheelV2")
    ).toMatchObject({
      catalogRevision: 2,
      nameEn: "Card Wheel",
      nameAr: "عجلة بطاقات",
      rendererKey: "cards_grid",
      purpose: "HOME",
      preset: "featuresWheelV2",
      schemaVersion: 2
    });
    expect(
      blockCatalog.find((item) => item.key === "policy.policy_rich_text.policyDocument")
    ).toMatchObject({
      nameEn: "Indexed Document",
      nameAr: "مستند بفهرس",
      rendererKey: "policy_rich_text"
    });
  });

  it("registers the seven product sections and the independent guide block", () => {
    expect(
      blockCatalog
        .filter((item) => item.purpose === "FEATURE_DETAIL")
        .map((item) => [item.rendererKey, item.preset])
    ).toEqual([
      ["feature_detail_hero", "featureDetailHero"],
      ["feature_guide", "default"],
      ["problem_solved", "featureDetailProblem"],
      ["how_it_works", "featureDetailProcess"],
      ["benefits", "featureDetailBenefits"],
      ["media_gallery", "featureDetailMedia"],
      ["feature_listing", "featureDetailRelated"],
      ["cta_banner", "featureDetailCta"]
    ]);
  });

  it("uses meaningful names and identities for every entry", () => {
    expect(blockCatalog.every((item) => item.nameAr.trim() && item.nameEn.trim())).toBe(true);
    expect(blockCatalog.every((item) => !item.nameAr.includes("TBD"))).toBe(true);
    expect(blockCatalog.every((item) => !item.nameEn.includes("TBD"))).toBe(true);
    expect(
      blockCatalog.every(
        (item) =>
          (item.purpose === null ||
            item.key === `${item.purpose.toLowerCase()}.${item.rendererKey}.${item.preset}`) &&
          item.styleKey === item.preset
      )
    ).toBe(true);
  });
});

describe("renderer catalogue", () => {
  it("seeds one active strict custom-code renderer", async () => {
    const upsert = vi.fn().mockResolvedValue({});

    await syncRendererCatalog({ widgetDefinition: { upsert } } as never);

    expect(rendererKeys.filter((key) => key === CUSTOM_CODE_RENDERER_KEY)).toHaveLength(1);
    const customCall = upsert.mock.calls.find(
      ([call]) => call.where.key === CUSTOM_CODE_RENDERER_KEY
    )?.[0];
    expect(customCall).toMatchObject({
      where: { key: CUSTOM_CODE_RENDERER_KEY },
      create: {
        key: CUSTOM_CODE_RENDERER_KEY,
        nameEn: "Custom HTML / CSS / JavaScript",
        nameAr: "HTML / CSS / JavaScript مخصص",
        category: "custom",
        schema: { contract: "custom-code", version: 1, strict: true },
        defaultConfig: defaultCustomCodeConfig(),
        status: "ACTIVE"
      }
    });
  });
});
