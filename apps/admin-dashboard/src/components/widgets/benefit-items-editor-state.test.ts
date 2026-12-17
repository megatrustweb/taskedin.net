import { describe, expect, it } from "vitest";

import {
  createEmptyBenefitItem,
  moveBenefitItem,
  readBenefitItems,
  updateBenefitItemDestination,
  writeBenefitItems
} from "./benefit-items-editor-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

const value: WidgetEditorValue = {
  config: { preservedConfig: true },
  contentAr: {
    benefits: [
      { description: "وصف أول", legacyAr: "يبقى", title: "الأول" },
      { description: "وصف ثانٍ", title: "الثاني" }
    ],
    preservedAr: "يبقى"
  },
  contentEn: {
    benefits: [
      { description: "First description", legacyEn: "stays", title: "First" },
      { description: "Second description", title: "Second" }
    ],
    preservedEn: "stays"
  },
  status: "ACTIVE"
};

describe("benefit items editor state", () => {
  it("preserves whitespace between keystrokes in both languages", () => {
    const items = readBenefitItems(value);
    const copy = { ar: "نص عربي ", en: "Two words\n" };
    items[0]!.description = copy;
    const roundTrip = readBenefitItems(writeBenefitItems(value, items));
    expect(roundTrip[0]!.description).toEqual(copy);
  });
  it("moves a selected icon with both translations and clears to the original check", () => {
    const items = readBenefitItems(value);
    items[0]!.iconKey = "target";
    const moved = writeBenefitItems(value, moveBenefitItem(items, 0, 1));
    expect(moved.contentEn.benefits).toMatchObject([
      {},
      { iconKey: "target", title: "First", legacyEn: "stays" }
    ]);
    expect(moved.contentAr.benefits).toMatchObject([
      {},
      { iconKey: "target", title: "الأول", legacyAr: "يبقى" }
    ]);
    const reset = readBenefitItems(moved);
    delete reset[1]!.iconKey;
    const restored = writeBenefitItems(moved, reset);
    for (const locale of [restored.contentAr, restored.contentEn]) {
      expect(locale.benefits).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ iconKey: expect.anything() })])
      );
    }
  });

  it("pairs legacy localized items by position and assigns stable IDs", () => {
    const items = readBenefitItems(value);

    expect(items.map(({ id }) => id)).toEqual(["benefit-item-1", "benefit-item-2"]);
    expect(items[0]).toMatchObject({
      description: { ar: "وصف أول", en: "First description" },
      title: { ar: "الأول", en: "First" }
    });
  });

  it("uses a stable ID from either locale without duplicating the paired benefit", () => {
    const items = readBenefitItems({
      contentAr: {
        benefits: [{ description: "وصف", id: "shared-benefit", title: "عنوان" }]
      },
      contentEn: {
        benefits: [{ description: "Description", title: "Title" }]
      }
    });

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      description: { ar: "وصف", en: "Description" },
      id: "shared-benefit",
      title: { ar: "عنوان", en: "Title" }
    });
  });

  it("preserves unknown localized fields when items are edited and reordered", () => {
    const items = readBenefitItems(value);
    const next = writeBenefitItems(value, [
      items[1]!,
      { ...items[0]!, description: { ...items[0]!.description, en: "Updated description" } }
    ]);
    const savedEn = next.contentEn.benefits as Array<Record<string, unknown>>;
    const savedAr = next.contentAr.benefits as Array<Record<string, unknown>>;

    expect(savedEn[1]).toMatchObject({
      description: "Updated description",
      id: "benefit-item-1",
      legacyEn: "stays"
    });
    expect(savedAr[1]).toMatchObject({ id: "benefit-item-1", legacyAr: "يبقى" });
    expect(next.contentEn.preservedEn).toBe("stays");
    expect(next.contentAr.preservedAr).toBe("يبقى");
    expect(next.config).toEqual({ preservedConfig: true });
  });

  it("creates complete records and safely bounds reordering", () => {
    expect(createEmptyBenefitItem("benefit-new")).toEqual({
      ctaLabel: { ar: "", en: "" },
      ctaPageId: "",
      description: { ar: "", en: "" },
      externalLinkKey: "",
      id: "benefit-new",
      link: "",
      preserved: { ar: {}, en: {} },
      title: { ar: "", en: "" }
    });
    const items = readBenefitItems(value);
    expect(moveBenefitItem(items, 0, 1).map(({ id }) => id)).toEqual([
      "benefit-item-2",
      "benefit-item-1"
    ]);
    expect(moveBenefitItem(items, -1, 1)).toEqual(items);
    expect(moveBenefitItem(items, 0, 20)).toEqual(items);
  });

  it("synchronizes a managed destination while preserving localized benefit CTA labels", () => {
    const localized = {
      ...value,
      contentAr: {
        ...value.contentAr,
        benefits: [{ id: "first", title: "الأول", ctaLabel: "اعرف المزيد" }]
      },
      contentEn: {
        ...value.contentEn,
        benefits: [{ id: "first", title: "First", ctaLabel: "Learn more" }]
      }
    };
    const next = updateBenefitItemDestination(localized, "first", {
      externalLinkKey: "free_trial",
      link: "",
      pageId: ""
    });

    expect(next.contentAr.benefits).toEqual([
      expect.objectContaining({ ctaLabel: "اعرف المزيد", externalLinkKey: "free_trial" })
    ]);
    expect(next.contentEn.benefits).toEqual([
      expect.objectContaining({ ctaLabel: "Learn more", externalLinkKey: "free_trial" })
    ]);
  });

  it("does not normalize an untouched legacy URL while other benefit copy is saved", () => {
    const legacy = {
      ...value,
      contentAr: { benefits: [{ id: "legacy", title: "قديم", url: "https://legacy.test" }] },
      contentEn: { benefits: [{ id: "legacy", title: "Legacy", url: "https://legacy.test" }] }
    };
    const [item] = readBenefitItems(legacy);
    const next = writeBenefitItems(legacy, [
      { ...item!, title: { ...item!.title, en: "Updated legacy" } }
    ]);

    for (const content of [next.contentAr, next.contentEn]) {
      expect(content.benefits).toEqual([expect.objectContaining({ url: "https://legacy.test" })]);
      expect((content.benefits as Array<Record<string, unknown>>)[0]).not.toHaveProperty("link");
    }
  });
});
it("moves both icon choices with the bilingual benefit and clears media independently", () => {
  const items = readBenefitItems(value);
  items[0]!.iconMediaId = "11111111-1111-4111-8111-111111111111";
  items[0]!.iconKey = "calendar";
  const next = writeBenefitItems(value, moveBenefitItem(items, 0, 1));
  const moved = readBenefitItems(next);
  expect(moved[1]).toMatchObject({
    iconMediaId: items[0]!.iconMediaId,
    iconKey: "calendar",
    title: items[0]!.title
  });
  moved[1]!.iconMediaId = "";
  const cleared = writeBenefitItems(next, moved);
  expect(JSON.stringify(cleared)).not.toContain("iconMediaId");
  expect(readBenefitItems(cleared)[1]!.iconKey).toBe("calendar");
});
