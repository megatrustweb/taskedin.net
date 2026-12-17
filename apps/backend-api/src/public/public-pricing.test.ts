import { resolvePublicPricing } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import { loadPublicPricing } from "./public-pricing.js";

const image = {
  id: "image",
  url: "/uploads/example.png",
  mimeType: "image/png" as const,
  altTextAr: "مهام",
  altTextEn: "Tasks",
  variants: []
};
const module = {
  id: "item",
  nameAr: "مهام",
  nameEn: "Tasks",
  tooltipAr: null,
  tooltipEn: null,
  iconMediaId: image.id,
  ordering: 0
};
const plan = {
  id: "starter",
  key: "starter",
  nameAr: "البداية",
  nameEn: "Starter",
  descriptionAr: null,
  descriptionEn: null,
  quoteRequestTypeId: "private-routing-id",
  quoteTitleAr: "عرض سعر",
  quoteTitleEn: "Get a quote",
  pricingType: "REQUEST_QUOTE",
  monthlyPrice: 49.25,
  yearlyPrice: 479,
  monthlyPriceBeforeDiscount: 69,
  yearlyPriceBeforeDiscount: 679,
  currency: "EGP",
  showTrialButton: false,
  ctaLabelAr: "جرّب",
  ctaLabelEn: "Try",
  ctaExternalLinkKey: "free_trial",
  isMostPopular: false,
  ordering: 1,
  featuresJson: { version: 1, features: [], limits: [] },
  modules: [{ pricingModule: module }]
};

function source(plans: unknown[]) {
  const prisma = {
    pricingPlan: { findMany: vi.fn().mockResolvedValue(plans) },
    pricingModule: { findMany: vi.fn().mockResolvedValue([module, { ...module, id: "item2" }]) },
    pricingComparisonRow: { findMany: vi.fn().mockResolvedValue([]) }
  };
  const media = vi
    .fn()
    .mockResolvedValue([image, { ...image, id: "video", mimeType: "video/mp4" }]);
  return { prisma, media, read: () => loadPublicPricing(prisma as never, media) };
}

describe("Public pricing", () => {
  it("omits comparison cells for unpublished plans", async () => {
    const { prisma, read } = source([plan]);
    prisma.pricingComparisonRow.findMany.mockResolvedValue([
      {
        id: "tasks",
        labelEn: "Tasks",
        labelAr: "المهام",
        ordering: 0,
        values: {
          version: 1,
          group: { key: "tools", labelEn: "Tools", labelAr: "الأدوات", ordering: 0 },
          cells: {
            starter: { kind: "included" },
            draft: { kind: "text", en: "Internal", ar: "داخلي" }
          }
        }
      }
    ]);
    const result = await read();
    expect(resolvePublicPricing(result).issues).toEqual([]);
    expect(result.comparisonRows[0]?.values.cells).toEqual({ starter: { kind: "included" } });
  });

  it.each(["REQUEST_QUOTE", undefined, "UNKNOWN"])(
    "hides stored numeric fields and internal routing for %s",
    async (pricingType) => {
      const { prisma, media, read } = source([{ ...plan, pricingType }]);
      const result = await read();
      expect(resolvePublicPricing(result).issues).toEqual([]);
      expect(prisma.pricingPlan.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: "PUBLISHED" }, take: 3 })
      );
      const item = result.plans[0];
      expect(item).toMatchObject({
        pricingType: "REQUEST_QUOTE",
        monthlyPrice: null,
        yearlyPrice: null,
        monthlyPriceBeforeDiscount: null,
        yearlyPriceBeforeDiscount: null,
        currency: null,
        ctaLabelEn: null,
        ctaLabelAr: null,
        ctaExternalLinkKey: null,
        showTrialButton: false,
        quoteTitleAr: "عرض سعر",
        quoteTitleEn: "Get a quote",
        modules: [module]
      });
      expect(item).not.toHaveProperty("quoteRequestTypeId");
      expect(JSON.stringify(result)).not.toContain("private-routing-id");
      expect(media).toHaveBeenCalledWith(["image"]);
      expect(result.media).toEqual([image]);
    }
  );

  it("projects mixed quote, fixed and starting plans independently", async () => {
    const { read } = source([
      { ...plan, showTrialButton: true },
      { ...plan, pricingType: "FIXED", id: "fixed" },
      { ...plan, pricingType: "STARTING_FROM", id: "starting" }
    ]);
    const result = await read();
    expect(resolvePublicPricing(result).issues).toEqual([]);
    expect(result.plans[0]).toMatchObject({
      pricingType: "REQUEST_QUOTE",
      showTrialButton: true,
      ctaExternalLinkKey: "free_trial",
      monthlyPrice: null,
      currency: null
    });
    for (const [index, pricingType] of ["FIXED", "STARTING_FROM"].entries()) {
      expect(result.plans[index + 1]).toMatchObject({
        pricingType,
        monthlyPrice: "49.25",
        yearlyPrice: "479",
        monthlyPriceBeforeDiscount: "69",
        yearlyPriceBeforeDiscount: "679",
        currency: "EGP",
        showTrialButton: false,
        quoteTitleAr: null,
        quoteTitleEn: null
      });
    }
  });
});
