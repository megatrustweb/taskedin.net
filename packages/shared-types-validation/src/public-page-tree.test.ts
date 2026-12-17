import { describe, expect, it } from "vitest";

import { publicPageTreeEntrySchema, publicPageTreeResponseSchema } from "./public-page-tree.ts";

const entry = {
  id: "page_features",
  purpose: "FEATURES_INDEX",
  titleAr: "المميزات",
  titleEn: "Features",
  slugAr: "المميزات",
  slugEn: "features",
  parentId: null,
  indexable: true,
  updatedAt: "2026-10-07T08:00:00.000Z",
  localeAvailability: { ar: true, en: true },
  template: { key: "features", nameAr: "المميزات", nameEn: "Features" }
};

describe("public Page tree contract", () => {
  it("accepts an independently available bilingual route", () => {
    expect(publicPageTreeEntrySchema.parse(entry)).toEqual(entry);
    expect(publicPageTreeResponseSchema.parse([entry])).toEqual([entry]);
  });

  it("accepts one unavailable locale without requiring optional display copy", () => {
    expect(
      publicPageTreeEntrySchema.parse({
        ...entry,
        titleAr: "",
        slugAr: "",
        localeAvailability: { ar: false, en: true },
        template: { ...entry.template, nameAr: "" }
      })
    ).toMatchObject({ localeAvailability: { ar: false, en: true } });
  });

  it("rejects missing readiness, malformed timestamps, and extra fields", () => {
    const { localeAvailability: _omitted, ...withoutAvailability } = entry;
    void _omitted;

    expect(publicPageTreeEntrySchema.safeParse(withoutAvailability).success).toBe(false);
    expect(publicPageTreeEntrySchema.safeParse({ ...entry, updatedAt: "not-a-date" }).success).toBe(
      false
    );
    expect(publicPageTreeEntrySchema.safeParse({ ...entry, secret: true }).success).toBe(false);
  });
});
