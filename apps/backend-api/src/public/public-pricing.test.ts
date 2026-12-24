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
  it("exposes only gallery icons and safe published module destinations everywhere", async () => {
    const linkUrl = "https://example.test/pricing?topic=tools";
    const entries = [
      { ...module, iconKey: "clock", linkPage: { id: "published", status: "PUBLISHED" } },
      { ...module, id: "external", iconKey: null, linkUrl },
      {
        ...module,
        id: "draft",
        iconKey: "invalid",
        linkPage: { id: "private-page", status: "DRAFT" }
      },
      { ...module, id: "bad-link", linkUrl: "https://user@example.test/path" }
    ];
    const { prisma, read } = source([
      { ...plan, modules: entries.map((pricingModule) => ({ pricingModule })) }
    ]);
    prisma.pricingModule.findMany.mockResolvedValue(entries);
    const result = await read();
    expect(resolvePublicPricing(result).issues).toEqual([]);
    expect(result.plans[0]?.modules).toEqual(result.modules);
    expect(result.modules[0]).toMatchObject({ iconKey: "clock", linkPageId: "published" });
    expect(result.modules[0]).not.toHaveProperty("linkUrl");
    expect(result.modules[1]).toMatchObject({ linkUrl });
    expect(result.modules[1]).not.toHaveProperty("linkPageId");
    for (const item of result.modules.slice(2)) {
      expect(item).not.toHaveProperty("iconKey");
      expect(item).not.toHaveProperty("linkPageId");
      expect(item).not.toHaveProperty("linkUrl");
    }
    expect(JSON.stringify(result)).not.toContain("private-page");
  });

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
        expect.objectContaining({ where: { status: "PUBLISHED" }, take: 5 })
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

  it("loads chosen feature artwork in the same batch as module icons", async () => {
    const features = [{ ar: "مهام", en: "Tasks", iconKey: "clock", iconMediaId: "feature-art" }];
    const { media, read } = source([{ ...plan, featuresJson: { ...plan.featuresJson, features } }]);
    const result = await read();
    expect(media).toHaveBeenCalledTimes(1);
    expect(media.mock.calls[0]![0]).toContain("feature-art");
    expect(result.plans[0]?.details.features).toEqual(features);
  });

  it("publishes only the active trial text and destination for each pricing mode", async () => {
    const trialLabel = { ar: "جرّب", en: "Start your trial" };
    const featuresJson = {
      ...plan.featuresJson,
      trialLabel,
      trialExternalLinkKey: "other_trial",
      ctaContactPage: true
    };
    const contact = { ...plan, pricingType: "FIXED", featuresJson, ctaExternalLinkKey: null };
    const { read } = source([
      { ...contact, showTrialButton: true },
      { ...contact, id: "hidden", pricingType: "STARTING_FROM" },
      { ...plan, id: "quote", featuresJson, showTrialButton: true },
      { ...plan, id: "hidden-quote", featuresJson },
      { ...contact, id: "ambiguous", ctaExternalLinkKey: "subscribe" }
    ]);
    const result = await read();
    expect(resolvePublicPricing(result).issues).toEqual([]);
    expect(result.plans.map((item) => item.details)).toEqual([
      featuresJson,
      { ...plan.featuresJson, ctaContactPage: true },
      plan.featuresJson,
      plan.featuresJson
    ]);
    expect(result.plans[2]).toMatchObject({ ctaLabelEn: "Try", ctaExternalLinkKey: "free_trial" });
    expect(result.plans[3]).toMatchObject({ ctaLabelEn: null, ctaExternalLinkKey: null });
  });

  it("projects mixed quote, fixed and starting plans independently", async () => {
    const { read } = source([
      { ...plan, showTrialButton: true },
      {
        ...plan,
        pricingType: "FIXED",
        id: "fixed",
        showTrialButton: true,
        ctaExternalLinkKey: "subscription"
      },
      { ...plan, pricingType: "STARTING_FROM", id: "starting" },
      { ...plan, id: "custom", showTrialButton: false },
      {
        ...plan,
        pricingType: "FIXED",
        id: "free",
        monthlyPrice: 0,
        yearlyPrice: 0,
        monthlyPriceBeforeDiscount: null,
        yearlyPriceBeforeDiscount: null
      }
    ]);
    const result = await read();
    expect(resolvePublicPricing(result).issues).toEqual([]);
    expect(result.plans[4]).toMatchObject({
      id: "free",
      monthlyPrice: "0",
      yearlyPrice: "0",
      monthlyPriceBeforeDiscount: null,
      yearlyPriceBeforeDiscount: null
    });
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
        showTrialButton: pricingType === "FIXED",
        ctaExternalLinkKey: pricingType === "FIXED" ? "subscription" : "free_trial",
        quoteTitleAr: null,
        quoteTitleEn: null
      });
    }
  });
});
