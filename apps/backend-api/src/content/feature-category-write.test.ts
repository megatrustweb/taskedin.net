import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { ContentService } from "./content.service.js";
import { FeatureCategoryDto, UpdateFeatureCategoryDto } from "./dto/content.dto.js";

const image = "526c04ab-e01b-402e-b87e-df0c6b046f52";
const icon = "7b2a3349-23db-4955-837d-0a94f85eb355";
const updatedAt = "2026-12-17T04:40:00.000Z";
const payload = {
  nameAr: "التعاون",
  nameEn: "Collaboration",
  slugAr: "التعاون",
  slugEn: "team-work",
  descriptionAr: "وصف",
  descriptionEn: "Description",
  imageMediaId: image,
  iconMediaId: icon,
  iconKey: "sparkles" as const
};
const imageFile = (id: string) => ({
  id,
  category: "IMAGE",
  publicUrl: "/uploads/" + id + ".png",
  mimeType: "image/png"
});
const category = { ...payload, id: "category", updatedAt: new Date(updatedAt) };
it("projects only available category artwork for the authenticated preview", async () => {
  const rows = [
    {
      ...category,
      image: { ...imageFile(image), storageKey: "internal" },
      icon: { ...imageFile(icon), deletedAt: new Date() }
    }
  ];
  const service = new ContentService(
    { featureCategory: { findMany: vi.fn().mockResolvedValue(rows) } } as unknown as PrismaService,
    {} as AuditService
  );
  const [row] = await service.featureCategories();
  expect(row?.previewMedia.map((entry) => entry.id)).toEqual([image]);
  expect(row).not.toHaveProperty("image");
  expect(row).not.toHaveProperty("icon");
  expect(row?.previewMedia[0]).not.toHaveProperty("storageKey");
});
function setup() {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([imageFile(image), imageFile(icon)]),
    featureCategory: {
      create: vi.fn().mockResolvedValue(category),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockResolvedValue(category)
    }
  };
  const db = { $transaction: vi.fn((work: (item: typeof tx) => unknown) => work(tx)) };
  const audit = { write: vi.fn() };
  const service = new ContentService(
    db as unknown as PrismaService,
    audit as unknown as AuditService
  );
  return { service, tx, audit };
}
function parse(body: unknown, dto: typeof FeatureCategoryDto = FeatureCategoryDto) {
  return strictValidationPipe(dto).transform(body, { type: "body" });
}

describe("Feature category media authoring", () => {
  it("accepts localized text, existing gallery values, nullable media and an explicit edit precondition", async () => {
    await expect(parse({ ...payload, nameEn: "  Collaboration " })).resolves.toMatchObject(payload);
    await expect(
      parse(
        { ...payload, iconMediaId: null, imageMediaId: null, updatedAt },
        UpdateFeatureCategoryDto
      )
    ).resolves.toMatchObject({ imageMediaId: null, iconMediaId: null, updatedAt });
    await expect(parse(payload, UpdateFeatureCategoryDto)).rejects.toMatchObject({ status: 400 });
    await expect(
      parse({ ...payload, updatedAt: "yesterday" }, UpdateFeatureCategoryDto)
    ).rejects.toMatchObject({ status: 400 });
  });
  it.each([
    { nameEn: " " },
    { nameAr: "a".repeat(201) },
    { slugEn: "../path" },
    { slugAr: "" },
    { descriptionEn: "x".repeat(2001) },
    { ordering: null },
    { ordering: -1 },
    { iconKey: "custom-html" },
    { iconKey: null },
    { imageMediaId: "uploads/file" },
    { iconMediaId: "" },
    { image: { connect: { id: image } } },
    { updatedAt }
  ])("rejects malformed or protected fields %o", async (fields) => {
    await expect(parse({ ...payload, ...fields })).rejects.toMatchObject({ status: 400 });
  });
  it("locks both images before creation and audits in the same transaction", async () => {
    const { tx, audit, service } = setup();
    await expect(service.createFeatureCategory(payload, "actor")).resolves.toEqual(category);
    const sql = tx.$queryRaw.mock.calls[0]?.[0];
    expect(sql.text).toContain('"deletedAt" IS NULL');
    expect(sql.text).toContain("ORDER BY id FOR SHARE");
    expect(sql.values).toEqual([image, icon]);
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.featureCategory.create.mock.invocationCallOrder[0]!
    );
    expect(tx.featureCategory.create).toHaveBeenCalledWith({
      data: expect.objectContaining(payload)
    });
    expect(audit.write).toHaveBeenCalledWith(
      {
        action: "feature_category.create",
        actorId: "actor",
        entityType: "FeatureCategory",
        entityId: category.id
      },
      tx
    );
  });
  it.each([
    null,
    { ...imageFile(icon), deletedAt: new Date() },
    { ...imageFile(icon), category: "OG_IMAGE" },
    { ...imageFile(icon), category: "DOCUMENT" },
    { ...imageFile(icon), mimeType: "video/mp4" },
    { ...imageFile(icon), publicUrl: "javascript:invalid" }
  ])("rejects missing, deleted, unsafe or non-image media", async (invalid) => {
    const { tx, service, audit } = setup();
    tx.$queryRaw.mockResolvedValue([imageFile(image), invalid].filter(Boolean));
    await expect(service.createFeatureCategory(payload, "actor")).rejects.toMatchObject({
      status: 400,
      response: { code: "FEATURE_CATEGORY_IMAGE_UNAVAILABLE", field: "iconMediaId" }
    });
    expect(tx.featureCategory.create).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });
  it("enforces different allowed artwork roles for icons and images", async () => {
    const { service, tx } = setup();
    tx.$queryRaw.mockResolvedValue([
      { ...imageFile(image), category: "OG_IMAGE" },
      { ...imageFile(icon), category: "LOGO" }
    ]);
    await expect(service.createFeatureCategory(payload, "actor")).resolves.toEqual(category);
    await expect(
      service.createFeatureCategory({ ...payload, imageMediaId: icon }, "actor")
    ).rejects.toMatchObject({
      response: { code: "FEATURE_CATEGORY_IMAGE_UNAVAILABLE", field: "imageMediaId" }
    });
  });
  it("allows clearing both media references with a versioned write, without persisting updatedAt from the caller", async () => {
    const { tx, audit, service } = setup();
    const data = { ...payload, iconMediaId: null, imageMediaId: null };
    await service.updateFeatureCategory(category.id, { ...data, updatedAt }, "actor");
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.featureCategory.updateMany).toHaveBeenCalledWith({
      data,
      where: { id: category.id, updatedAt: new Date(updatedAt) }
    });
    expect(tx.featureCategory.updateMany.mock.calls[0]?.[0].data).not.toHaveProperty("updatedAt");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "feature_category.update", entityId: category.id }),
      tx
    );
  });
  it("rejects stale writes, deduplicates media locks and reports a deleted record", async () => {
    const { tx, audit, service } = setup();
    tx.featureCategory.updateMany.mockResolvedValue({ count: 0 });
    const update = () =>
      service.updateFeatureCategory(
        category.id,
        { ...payload, iconMediaId: image, updatedAt },
        "actor"
      );
    await expect(update()).rejects.toMatchObject({
      status: 409,
      response: { code: "FEATURE_CATEGORY_CONFLICT" }
    });
    expect(tx.$queryRaw.mock.calls[0]?.[0].values).toEqual([image]);
    tx.featureCategory.findUnique.mockResolvedValue(null);
    await expect(update()).rejects.toMatchObject({ status: 404 });
    expect(audit.write).not.toHaveBeenCalled();
  });
});
