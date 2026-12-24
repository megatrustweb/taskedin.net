import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { PricingService } from "./pricing.service.js";

const moduleId = "module";
const names = { nameAr: "الوقت", nameEn: "Time" };
const updatedAt = "2026-11-01T12:00:00.000Z";
const plan = { id: "plan", ...names };
const page = { id: "page", purpose: "STANDARD", titleAr: "الرئيسية", titleEn: "Home" };
const linkUrl = "https://example.test/path?topic=pricing";

function fixture() {
  const tx = {
    $queryRaw: vi.fn(),
    pricingModule: {
      findUnique: vi.fn().mockResolvedValue({ id: moduleId }),
      update: vi.fn().mockResolvedValue({ id: moduleId }),
      delete: vi.fn()
    },
    pricingPlan: { findMany: vi.fn().mockResolvedValue([plan]), updateMany: vi.fn() },
    page: { findFirst: vi.fn() },
    pageWidget: {
      findMany: vi.fn().mockResolvedValue([
        { id: "s1", page },
        { id: "s2", page }
      ])
    },
    templateSection: {
      findMany: vi.fn().mockResolvedValue([{ id: "s3", template: { id: "template", ...names } }])
    },
    blockDefinition: { findMany: vi.fn().mockResolvedValue([{ id: "block", ...names }]) }
  };
  const db = { ...tx, $transaction: vi.fn((callback) => callback(tx)) };
  const audit = { write: vi.fn() };
  return { tx, service: new PricingService(db as never, audit as never), audit };
}

describe("Pricing module usage", () => {
  it("includes hidden and unpublished references, deduplicates by owner and redacts restricted titles", async () => {
    const { service, tx } = fixture();
    const usage = await service.pricingModuleUsage(moduleId, [
      "pages.read",
      "templates.read",
      "blocks.read"
    ]);
    const config = { path: ["comparisonGroups"], array_contains: [{ moduleId }] };
    for (const delegate of [tx.pageWidget, tx.templateSection]) {
      expect(delegate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { config } })
      );
    }
    expect(tx.blockDefinition.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { defaultConfig: config } })
    );
    expect(usage.plans).toEqual([plan]);
    expect(usage.blocks).toEqual([
      { kind: "page", id: page.id, nameAr: page.titleAr, nameEn: page.titleEn },
      { kind: "template", id: "template", ...names },
      { kind: "block", id: "block", ...names }
    ]);
    const limited = await service.pricingModuleUsage(moduleId, ["blocks.read"]);
    expect(limited.usageVersion).toEqual(usage.usageVersion);
    expect(limited.blocks).toMatchObject([
      { kind: "page", id: "restricted-0", nameEn: "Page" },
      { kind: "template", id: "restricted-1", nameEn: "Template" },
      usage.blocks[2]
    ]);
  });

  it.each([
    ["FEATURE_DETAIL", "features.read"],
    ["BLOG_POST", "blog.read"]
  ])(
    "keeps a %s title private without the corresponding permission",
    async (purpose, permission) => {
      const { tx, service } = fixture();
      tx.pageWidget.findMany.mockResolvedValue([{ id: "section", page: { ...page, purpose } }]);
      const limited = await service.pricingModuleUsage(moduleId, ["pages.read"]);
      expect(limited.blocks[0]).toMatchObject({ kind: "page", id: "restricted-0", nameEn: "Page" });
      const full = await service.pricingModuleUsage(moduleId, ["pages.read", permission]);
      expect(full.blocks[0]).toMatchObject({ id: page.id, nameEn: page.titleEn });
    }
  );

  it("requires an updated confirmation after any usage change, even without plan links", async () => {
    const { tx, service, audit } = fixture();
    const previous = await service.pricingModuleUsage(moduleId);
    tx.pricingPlan.findMany.mockResolvedValue([]);
    for (const version of [undefined, previous.usageVersion]) {
      await expect(
        service.deletePricingModule(moduleId, updatedAt, "staff", version)
      ).rejects.toBeInstanceOf(ConflictException);
    }
    expect(tx.pricingModule.delete).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("detaches confirmed assignments, refreshes affected plan versions and audits once", async () => {
    const { tx, service, audit } = fixture();
    const { usageVersion } = await service.pricingModuleUsage(moduleId);
    await service.deletePricingModule(moduleId, updatedAt, "staff", usageVersion);
    expect(tx.pricingModule.delete).toHaveBeenCalledWith({
      where: { id: moduleId, updatedAt: new Date(updatedAt) }
    });
    expect(tx.pricingPlan.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [plan.id] } },
      data: { updatedAt: expect.any(Date) }
    });
    expect(audit.write).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        actorId: "staff",
        action: "pricing_module.delete",
        entityId: moduleId
      }),
      tx
    );
  });

  it("reports a missing module without querying content", async () => {
    const { tx, service } = fixture();
    tx.pricingModule.findUnique.mockResolvedValue(null);
    await expect(service.pricingModuleUsage(moduleId)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.pageWidget.findMany).not.toHaveBeenCalled();
  });
});

describe("Pricing module editing", () => {
  it.each([
    { iconKey: "unknown-gallery-icon" },
    { linkUrl, linkPageId: page.id },
    { linkPageId: "missing" },
    { linkUrl: "/internal" },
    { linkUrl: "javascript:alert(1)" },
    { linkUrl: "https://user:password@example.test/" },
    { linkUrl: "https://@example.test/" },
    { linkUrl: "https://example.test/%2e%2e/path" }
  ])("rejects invalid gallery or destination values %j", async (values) => {
    const { tx, service, audit } = fixture();
    await expect(
      service.updatePricingModule(moduleId, { ...names, updatedAt, ...values })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.pricingModule.update).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("switches destinations exclusively and allows restoring the default icon", async () => {
    const { tx, service } = fixture();
    tx.page.findFirst.mockResolvedValue({ id: page.id });
    await service.updatePricingModule(moduleId, {
      ...names,
      updatedAt,
      iconKey: "clock",
      linkPageId: page.id
    });
    expect(tx.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: page.id, status: "PUBLISHED" } })
    );
    expect(tx.pricingModule.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ linkUrl: null, linkPageId: page.id, iconKey: "clock" })
      })
    );
    await service.updatePricingModule(moduleId, { ...names, updatedAt, iconKey: null, linkUrl });
    expect(tx.pricingModule.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ linkUrl, linkPageId: null, iconKey: null })
      })
    );
  });
});
