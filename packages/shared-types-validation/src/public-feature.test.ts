import { describe, expect, it } from "vitest";

import {
  publicFeatureIconKeySchema,
  publicFeatureIconKeys,
  publicFeatureCategorySchema
} from "./public-feature.ts";
import { blockIconKeys } from "./block-icons.ts";

describe("public feature icon contract", () => {
  it("supports the full gallery on bilingual categories and defaults legacy values to layers", () => {
    const category = {
      id: "category",
      nameAr: "فريق",
      nameEn: "Team",
      slugAr: "فريق",
      slugEn: "team"
    };
    expect(publicFeatureCategorySchema.parse(category).iconKey).toBe("layers");
    for (const iconKey of blockIconKeys) {
      expect(
        publicFeatureCategorySchema.parse({
          ...category,
          iconKey,
          imageMediaId: null,
          iconMediaId: null
        }).iconKey
      ).toBe(iconKey);
    }
    for (const invalid of [
      { iconKey: "<svg>" },
      { iconKey: null },
      { imageMediaId: "https://example.invalid/image" },
      { raw: true }
    ]) {
      expect(publicFeatureCategorySchema.safeParse({ ...category, ...invalid }).success).toBe(
        false
      );
    }
  });
  it("keeps all original feature icons while accepting the entire managed gallery", () => {
    expect(publicFeatureIconKeys).toHaveLength(15);
    expect(blockIconKeys).toEqual(expect.arrayContaining([...publicFeatureIconKeys]));
    for (const key of blockIconKeys) {
      expect(publicFeatureIconKeySchema.parse(key)).toBe(key);
    }
  });

  it("rejects arbitrary icon and markup values", () => {
    expect(publicFeatureIconKeySchema.safeParse("<svg onload=alert(1)>").success).toBe(false);
    expect(publicFeatureIconKeySchema.safeParse("unknown-icon").success).toBe(false);
  });
});
