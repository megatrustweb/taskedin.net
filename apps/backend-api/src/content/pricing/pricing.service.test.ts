import { BadRequestException, ConflictException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import { describe, expect, it, vi } from "vitest";
import { PricingService } from "./pricing.service.js";

const names = { nameAr: "البداية", nameEn: "Starter" };
const updatedAt = "2026-10-01T10:00:00.001Z";

function pricingService() {
  const prisma = {
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
    pageWidget: { findMany: vi.fn().mockResolvedValue([]) },
    templateSection: { findMany: vi.fn().mockResolvedValue([]) },
    blockDefinition: { findMany: vi.fn().mockResolvedValue([]) },
    requestType: { findFirst: vi.fn().mockResolvedValue({ id: "type" }) },
    externalLink: { findUnique: vi.fn() },
    mediaFile: { findFirst: vi.fn(), findMany: vi.fn() },
    pricingPlan: {
      count: vi.fn().mockResolvedValue(1),
      create: vi.fn().mockResolvedValue({ id: "plan-1" }),
      delete: vi.fn().mockResolvedValue({ id: "plan-1", key: "starter" }),
      findUnique: vi
        .fn()
        .mockResolvedValue({ key: "starter", status: "DRAFT", featuresJson: validPlanDetails }),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({ id: "plan-1" }),
      updateMany: vi.fn()
    },
    pricingModule: {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue({ id: "module" }),
      update: vi.fn().mockResolvedValue({ id: "module" }),
      delete: vi.fn()
    }
  };
  const audit = { write: vi.fn() };
  const database = { $transaction: vi.fn((callback) => callback(prisma)) };
  return {
    database,
    prisma,
    audit,
    service: new PricingService(database as never, audit as never)
  };
}

const validPlanDetails = {
  version: 1 as const,
  features: [{ ar: "ميزة", en: "Feature" }],
  limits: []
};

describe("PricingService", () => {
  it("rejects malformed plan JSON before persistence", async () => {
    const { prisma, service } = pricingService();
    await expect(
      service.createPricingPlan({
        key: "starter",
        nameAr: "البداية",
        nameEn: "Starter",
        featuresJson: { features: ["legacy"] }
      })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.pricingPlan.create).not.toHaveBeenCalled();
  });

  const base = {
    ...names,
    key: "starter",
    featuresJson: validPlanDetails,
    status: "PUBLISHED" as const
  };
  const numeric = { ...base, monthlyPrice: "40.25", yearlyPrice: "399", currency: "EGP" };

  it("rejects missing feature media and inactive custom secondary links before saving", async () => {
    const { service, prisma } = pricingService();
    const offer = { ...numeric, pricingType: "FIXED" as const, showTrialButton: true };
    prisma.mediaFile.findMany.mockResolvedValue([]);
    await expect(
      service.createPricingPlan({
        ...offer,
        featuresJson: {
          ...validPlanDetails,
          features: [{ ar: "ميزة", en: "Feature", iconMediaId: "missing" }]
        }
      })
    ).rejects.toThrow(/feature image/);
    expect(prisma.$queryRaw).toHaveBeenCalled();
    const featuresJson = { ...validPlanDetails, trialExternalLinkKey: "other_trial" };
    prisma.externalLink.findUnique.mockResolvedValue({
      status: "INACTIVE",
      url: "https://example.test/trial"
    });
    await expect(service.createPricingPlan({ ...offer, featuresJson })).rejects.toThrow(
      /secondary link/
    );
    expect(prisma.pricingPlan.create).not.toHaveBeenCalled();
    prisma.externalLink.findUnique.mockResolvedValue({
      status: "ACTIVE",
      url: "https://example.test/trial"
    });
    await service.createPricingPlan({ ...offer, featuresJson });
    expect(prisma.pricingPlan.create.mock.calls[0]![0].data.featuresJson).toEqual(featuresJson);
  });

  it("publishes a fifth plan in a serializable transaction counting published plans only", async () => {
    const { database, prisma, service } = pricingService();
    prisma.pricingPlan.count.mockResolvedValue(4);
    await service.createPricingPlan({ ...base, showTrialButton: false });
    expect(database.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable"
    });
    expect(prisma.pricingPlan.count).toHaveBeenCalledWith({ where: { status: "PUBLISHED" } });
    expect(prisma.pricingPlan.create).toHaveBeenCalledOnce();
  });

  it("prevents publishing a sixth plan on create and on draft promotion", async () => {
    const { prisma, audit, service } = pricingService();
    prisma.pricingPlan.count.mockResolvedValue(5);
    await expect(service.createPricingPlan(base)).rejects.toThrow(/at most 5 published plans/i);
    await expect(service.updatePricingPlan("plan-1", { ...base, updatedAt })).rejects.toThrow(
      /at most 5 published plans/i
    );
    expect(prisma.pricingPlan.create).not.toHaveBeenCalled();
    expect(prisma.pricingPlan.update).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("allows draft creation and edits to published plans at capacity", async () => {
    const { prisma, service } = pricingService();
    prisma.pricingPlan.count.mockResolvedValue(5);
    await service.createPricingPlan({
      ...base,
      key: "draft",
      status: "DRAFT",
      showTrialButton: false
    });
    prisma.pricingPlan.findUnique.mockResolvedValue({ ...base, showTrialButton: false });
    await service.updatePricingPlan("plan-1", { ...base, updatedAt });
    expect(prisma.pricingPlan.count).not.toHaveBeenCalled();
    expect(prisma.pricingPlan.create).toHaveBeenCalledOnce();
    expect(prisma.pricingPlan.update).toHaveBeenCalledOnce();
  });

  it("reports a concurrent publication conflict without logging success", async () => {
    const { prisma, audit, service } = pricingService();
    prisma.pricingPlan.count.mockResolvedValue(4);
    prisma.pricingPlan.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("write conflict", {
        code: "P2034",
        clientVersion: "6.11.1"
      })
    );
    await expect(
      service.createPricingPlan({ ...base, showTrialButton: false })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("keeps stable plan keys immutable", async () => {
    const { prisma, service } = pricingService();
    await expect(
      service.updatePricingPlan("plan-1", { ...names, updatedAt, key: "renamed" })
    ).rejects.toThrow(/cannot be changed/i);
    expect(prisma.pricingPlan.update).not.toHaveBeenCalled();
  });

  it("deletes the requested plan version and clears its legacy comparison cells atomically", async () => {
    const { prisma, service, audit } = pricingService();
    await expect(service.deletePricingPlan("plan-1", updatedAt, "staff")).resolves.toEqual({
      id: "plan-1",
      deleted: true
    });
    expect(prisma.pricingPlan.delete).toHaveBeenCalledWith({
      where: { id: "plan-1", updatedAt: new Date(updatedAt) },
      select: { key: true }
    });
    expect(prisma.$executeRaw).toHaveBeenCalledWith(expect.anything(), "starter", "starter");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "pricing_plan.delete",
        actorId: "staff",
        entityId: "plan-1"
      }),
      prisma
    );
  });

  it("defaults to a quote, validates its route and audits with the mutation", async () => {
    const { prisma, service, audit } = pricingService();
    prisma.externalLink.findUnique.mockResolvedValue({
      status: "ACTIVE",
      url: "https://example.org/trial"
    });
    await service.createPricingPlan(base, "staff");
    expect(prisma.externalLink.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { key: "free_trial" } })
    );
    expect(prisma.pricingPlan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          pricingType: "REQUEST_QUOTE",
          showTrialButton: true,
          ctaExternalLinkKey: "free_trial"
        })
      })
    );
    expect(prisma.requestType.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { key: "pricing_quote", isActive: true } })
    );
    expect(audit.write).toHaveBeenCalledWith(
      {
        action: "pricing_plan.create",
        entityId: "plan-1",
        entityType: "PricingPlan",
        actorId: "staff"
      },
      prisma
    );
  });

  it("does not clear saved numeric fields on a switch to quote and replaces modules atomically", async () => {
    const { prisma, service } = pricingService();
    prisma.pricingPlan.findUnique.mockResolvedValue({
      ...base,
      pricingType: "FIXED",
      ctaExternalLinkKey: "subscription",
      ctaLabelEn: "Subscribe",
      showTrialButton: false,
      monthlyPrice: "40",
      yearlyPrice: "400",
      currency: "EGP"
    });
    prisma.pricingModule.count.mockResolvedValue(1);
    await service.updatePricingPlan("plan-1", {
      ...names,
      updatedAt,
      pricingType: "REQUEST_QUOTE",
      monthlyPrice: null,
      yearlyPrice: null,
      currency: null,
      monthlyPriceBeforeDiscount: null,
      yearlyPriceBeforeDiscount: null,
      moduleIds: ["module"]
    });
    const { where, data } = prisma.pricingPlan.update.mock.calls[0]![0];
    expect(where).toEqual({ id: "plan-1", updatedAt: new Date(updatedAt) });
    expect(data).toMatchObject({
      showTrialButton: false,
      ctaExternalLinkKey: null,
      ctaLabelEn: null
    });
    expect(data.modules).toEqual({
      deleteMany: { pricingModuleId: { notIn: ["module"] } },
      createMany: { data: [{ pricingModuleId: "module" }], skipDuplicates: true }
    });
    for (const key of [
      "monthlyPrice",
      "yearlyPrice",
      "monthlyPriceBeforeDiscount",
      "yearlyPriceBeforeDiscount",
      "currency"
    ])
      expect(data).not.toHaveProperty(key);
  });

  it.each(["FIXED", "STARTING_FROM"] as const)(
    "validates published prices for %s",
    async (pricingType) => {
      const { prisma, service } = pricingService();
      const priced = { ...numeric, pricingType };
      await expect(service.createPricingPlan({ ...priced, yearlyPrice: null })).rejects.toThrow(
        /period/
      );
      await expect(service.createPricingPlan({ ...priced, currency: null })).rejects.toThrow(
        /currency/
      );
      await expect(
        service.createPricingPlan({ ...priced, monthlyPriceBeforeDiscount: "39" })
      ).rejects.toThrow(/original/);
      expect(prisma.pricingPlan.create).not.toHaveBeenCalled();
      await service.createPricingPlan(priced);
      expect(prisma.pricingPlan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ ...priced, showTrialButton: true })
        })
      );
      expect(prisma.requestType.findFirst).not.toHaveBeenCalled();
    }
  );

  it.each(["FIXED", "STARTING_FROM"] as const)(
    "requires a single primary destination and keeps independent trial text for %s",
    async (pricingType) => {
      const { prisma, service, audit } = pricingService();
      const trialLabel = { ar: "جرّب مجانًا", en: "Start your free trial" };
      const featuresJson = { ...validPlanDetails, trialLabel, ctaContactPage: true };
      const priced = { ...numeric, pricingType };
      const external = { ...priced, ctaExternalLinkKey: "subscribe" };
      prisma.pricingPlan.findUnique.mockResolvedValue(external);
      await expect(service.createPricingPlan({ ...external, featuresJson })).rejects.toThrow(
        /Contact page/
      );
      const edit = { ...names, updatedAt, featuresJson };
      await expect(service.updatePricingPlan("plan-1", edit)).rejects.toThrow(/Contact page/);
      prisma.pricingPlan.findUnique.mockResolvedValue({ ...priced, featuresJson });
      await expect(
        service.updatePricingPlan("plan-1", {
          ...names,
          ctaExternalLinkKey: "subscribe",
          updatedAt
        })
      ).rejects.toThrow(/Contact page/);
      expect(audit.write).not.toHaveBeenCalled();
      prisma.pricingPlan.findUnique.mockResolvedValue(external);
      await service.updatePricingPlan("plan-1", { ...edit, ctaExternalLinkKey: null });
      expect(prisma.pricingPlan.update.mock.calls[0]![0].data).toMatchObject({
        featuresJson,
        ctaExternalLinkKey: null
      });
      expect(prisma.externalLink.findUnique).not.toHaveBeenCalled();
    }
  );

  it("honors an explicitly hidden trial without requiring a link on create", async () => {
    const { prisma, service } = pricingService();
    await service.createPricingPlan({ ...base, showTrialButton: false });
    expect(prisma.externalLink.findUnique).not.toHaveBeenCalled();
    expect(prisma.pricingPlan.create.mock.calls[0]![0].data.showTrialButton).toBe(false);
  });

  it("rejects missing trial destinations and inactive custom forms", async () => {
    const { prisma, service } = pricingService();
    await expect(service.createPricingPlan({ ...base, showTrialButton: true })).rejects.toThrow(
      /managed external link/
    );
    prisma.requestType.findFirst.mockResolvedValue(null);
    await expect(
      service.createPricingPlan({ ...base, quoteRequestTypeId: "disabled" })
    ).rejects.toThrow(/active quote/);
    expect(prisma.requestType.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "disabled", isActive: true } })
    );
    expect(prisma.pricingPlan.create).not.toHaveBeenCalled();
  });

  it("checks a saved trial link when activated while allowing unrelated hidden metadata to be retained", async () => {
    const { prisma, service } = pricingService();
    const saved = {
      ...base,
      pricingType: "REQUEST_QUOTE" as const,
      ctaExternalLinkKey: "free_trial",
      showTrialButton: false
    };
    prisma.pricingPlan.findUnique.mockResolvedValue(saved);
    await service.updatePricingPlan("plan-1", { ...saved, updatedAt });
    expect(prisma.externalLink.findUnique).not.toHaveBeenCalled();
    await expect(
      service.updatePricingPlan("plan-1", { ...saved, showTrialButton: true, updatedAt })
    ).rejects.toThrow(/managed pricing destination/);
    prisma.externalLink.findUnique.mockResolvedValue({
      status: "ACTIVE",
      url: "https://example.org/trial"
    });
    await service.updatePricingPlan("plan-1", { ...saved, showTrialButton: true, updatedAt });
    expect(prisma.pricingPlan.update).toHaveBeenCalledTimes(2);
  });

  it("validates active module images and supports explicitly clearing the image", async () => {
    const { prisma, service } = pricingService();
    const dto = { ...names, iconMediaId: "icon" };
    const image = { id: "icon", publicUrl: "https://example.org/icon.png", mimeType: "image/png" };
    for (const file of [
      null,
      { ...image, mimeType: "video/mp4" },
      { ...image, deletedAt: new Date() }
    ]) {
      prisma.mediaFile.findFirst.mockResolvedValue(file);
      await expect(service.createPricingModule(dto)).rejects.toThrow(/image/);
    }
    expect(prisma.pricingModule.create).not.toHaveBeenCalled();
    prisma.mediaFile.findFirst.mockResolvedValue(image);
    await service.createPricingModule(dto);
    expect(prisma.mediaFile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "icon", deletedAt: null } })
    );
    expect(prisma.pricingModule.create).toHaveBeenCalledWith({
      data: expect.objectContaining(dto)
    });
    await service.updatePricingModule("module", { ...names, updatedAt, iconMediaId: null });
    expect(prisma.pricingModule.update).toHaveBeenCalledWith({
      where: { id: "module", updatedAt: new Date(updatedAt) },
      data: expect.objectContaining({ iconMediaId: null })
    });
  });

  it("reports module usage and only deletes an unreferenced matching version", async () => {
    const { prisma, service, audit } = pricingService();
    const plans = [{ id: "plan-1", ...names }];
    prisma.pricingPlan.findMany.mockResolvedValueOnce(plans);
    await expect(service.deletePricingModule("module", updatedAt)).rejects.toMatchObject({
      status: 409,
      response: { code: "PRICING_MODULE_IN_USE", plans }
    });
    expect(prisma.pricingModule.delete).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
    await expect(service.deletePricingModule("module", updatedAt)).resolves.toEqual({
      id: "module",
      deleted: true
    });
    expect(prisma.pricingModule.delete).toHaveBeenCalledWith({
      where: { id: "module", updatedAt: new Date(updatedAt), plans: { none: {} } }
    });
  });

  it("requires versions and reports stale writes without logging success", async () => {
    const { prisma, service, audit } = pricingService();
    await expect(service.updatePricingModule("module", names)).rejects.toThrow(/version/);
    prisma.pricingPlan.delete.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("stale", { code: "P2025", clientVersion: "6.11.1" })
    );
    await expect(service.deletePricingPlan("plan-1", updatedAt)).rejects.toBeInstanceOf(
      ConflictException
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });
});
