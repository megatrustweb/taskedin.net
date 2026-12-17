import { publicFeatureCategorySchema } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../database/prisma.service.js";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import { DisabledCaptchaVerifier } from "./captcha/captcha-verifier.js";
import { PublicService } from "./public.service.js";

const image = "54f39672-2468-42be-977f-4dbacc294629";
const icon = "ef9991d5-5494-478a-b1be-4d7dbb3148d3";
const index = {
  id: "index",
  purpose: "FEATURES_INDEX",
  parentId: null,
  parent: null,
  titleAr: "المميزات",
  titleEn: "Features",
  slugAr: "خصائص",
  slugEn: "feature-areas",
  internalNote: "PRIVATE"
};
const page = {
  ...index,
  id: "detail",
  purpose: "FEATURE_DETAIL",
  parentId: index.id,
  parent: { ...index, status: "PUBLISHED" }
};
const category = {
  id: "category",
  nameAr: "التعاون",
  nameEn: "Collaboration",
  descriptionAr: "وصف",
  descriptionEn: "Description",
  slugAr: "التعاون",
  slugEn: "team-work",
  imageMediaId: image,
  iconMediaId: icon,
  iconKey: "sparkles",
  createdById: "PRIVATE"
};
const linkedSection = (pageId: string, renderer: string, id: string, locale = "contentAr") => ({
  pageId,
  widgetDefinition: { key: renderer },
  [locale]: {
    [renderer === "cards_grid" ? "cards_grid" : "featureHighlights"]: [{ featureCategoryId: id }]
  }
});

function setup() {
  const db = {
    feature: {
      findMany: vi
        .fn()
        .mockResolvedValue([{ id: "feature", pageId: page.id, page, category, iconKey: "layers" }])
    },
    featureCategory: { findMany: vi.fn().mockResolvedValue([category]) },
    page: {
      findFirst: vi.fn().mockResolvedValue(index),
      findMany: vi.fn().mockResolvedValue([page, index])
    },
    pageWidget: { findMany: vi.fn().mockResolvedValue([]) },
    mediaFile: {
      findMany: vi.fn().mockResolvedValue(
        [image, icon].map((id) => ({
          id,
          mimeType: "image/png",
          publicUrl: "/uploads/" + id + ".png"
        }))
      )
    }
  };
  const service = new PublicService(
    db as unknown as PrismaService,
    {} as never,
    {} as never,
    new PublicReadCacheService(),
    new DisabledCaptchaVerifier()
  );
  return { db, service };
}

describe("public Feature Category projection", () => {
  it("projects current bilingual category and gallery data with a reachable index and deduplicated image sidecar", async () => {
    const { db, service } = setup();
    const response = await service.features();
    expect(publicFeatureCategorySchema.parse(response.categories[0])).toMatchObject({
      nameAr: category.nameAr,
      slugEn: category.slugEn,
      descriptionAr: category.descriptionAr,
      descriptionEn: category.descriptionEn,
      imageMediaId: image,
      iconMediaId: icon,
      iconKey: "sparkles"
    });
    expect(response.items[0]?.category).toEqual(response.categories[0]);
    expect(response.indexPage).toMatchObject({
      id: index.id,
      slugAr: index.slugAr,
      slugEn: index.slugEn
    });
    expect(db.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: index.id, status: "PUBLISHED", purpose: "FEATURES_INDEX" }
      })
    );
    expect(JSON.stringify(response)).not.toContain("PRIVATE");
    expect(response.media.map((file) => file.id).sort()).toEqual([image, icon].sort());
    expect(db.mediaFile.findMany).toHaveBeenCalledTimes(1);
    expect(db.pageWidget.findMany).not.toHaveBeenCalled();
  });
  it.each(["cards_grid", "feature_listing"])(
    "includes an empty category explicitly chosen on a published %s section",
    async (renderer) => {
      const { db, service } = setup();
      db.feature.findMany.mockResolvedValue([]);
      db.featureCategory.findMany.mockResolvedValue([
        { ...category, iconKey: "unknown" },
        { ...category, id: "extra" },
        { ...category, id: "unused" }
      ]);
      db.pageWidget.findMany.mockResolvedValue([
        linkedSection(index.id, renderer, category.id),
        linkedSection(index.id, renderer, "extra", "contentEn"),
        linkedSection("draft", renderer, "unused")
      ]);
      const response = await service.features();
      expect(response.categories.map((row) => row.id)).toEqual([category.id, "extra"]);
      expect(response.categories[0]?.iconKey).toBe("layers");
      expect(response.indexPage?.id).toEqual(index.id);
      expect(db.pageWidget.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ page: { status: "PUBLISHED" }, status: "ACTIVE" })
        })
      );
    }
  );
  it("bounds the card scan and stops once all categories have a published placement", async () => {
    const { db, service } = setup();
    db.feature.findMany.mockResolvedValue([]);
    const batch = Array.from({ length: 64 }, (_, id) => ({
      ...linkedSection(index.id, "cards_grid", "other"),
      id: String(id)
    }));
    db.pageWidget.findMany
      .mockResolvedValueOnce(batch)
      .mockResolvedValueOnce([
        ...batch.slice(0, 63),
        { ...linkedSection(index.id, "cards_grid", category.id), id: "last" }
      ]);
    expect((await service.features()).categories.map((row) => row.id)).toEqual([category.id]);
    expect(db.pageWidget.findMany).toHaveBeenCalledTimes(2);
    expect(db.pageWidget.findMany.mock.calls[1]?.[0]).toMatchObject({
      cursor: { id: "63" },
      skip: 1,
      take: 64
    });
  });

  it("omits orphaned and draft-only routes, categories and their media", async () => {
    const { db, service } = setup();
    db.page.findMany.mockResolvedValue([page, { ...index, parentId: "unpublished" }]);
    db.pageWidget.findMany.mockResolvedValue([linkedSection(index.id, "cards_grid", category.id)]);
    expect(await service.features()).toEqual({
      items: [],
      categories: [],
      indexPage: null,
      media: []
    });
    expect(db.mediaFile.findMany).not.toHaveBeenCalled();
    expect(db.page.findFirst).not.toHaveBeenCalled();
  });
});
