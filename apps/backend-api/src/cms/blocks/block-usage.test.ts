import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../database/prisma.service.js";
import { blockFilter } from "./block-query.js";
import { blockPageUsage, blockTemplateUsage, usageByBlock } from "./block-usage.js";

const blockDefinitionId = "block_1";
const query = { page: 1, pageSize: 10 } as const;

describe("blocks library search", () => {
  it.each(["DEVICE SHOWCASE", "عرض الجهاز"])(
    "matches previous names in both languages (%s)",
    (search) => {
      const filter = blockFilter({ ...query, family: "hero", search }, []);
      expect(filter.OR).toContainEqual({
        key: { in: expect.arrayContaining(["home.hero.homeHeroV2"]) }
      });
      expect(filter.key).toEqual({ in: expect.arrayContaining(["home.hero.homeHeroV2"]) });
    }
  );
});

describe("block usage", () => {
  it("applies the same owner scope to summarized counts, filters and usage details", async () => {
    const pageWidget = { groupBy: vi.fn().mockResolvedValue([]) };
    const templateSection = { groupBy: vi.fn() };
    const prisma = { pageWidget, templateSection } as unknown as PrismaService;
    const permissions = ["pages.read", "features.read"];
    const page = { purpose: { notIn: ["BLOG_POST"] } };
    const filter = blockFilter({ ...query, pageId: "p" }, permissions);
    expect(filter.pageWidgets).toEqual({ some: { pageId: "p", page } });
    await usageByBlock(prisma, ["b"], permissions);
    expect(pageWidget.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { blockDefinitionId: { in: ["b"] }, page } })
    );
    expect(templateSection.groupBy).not.toHaveBeenCalled();
    const denied = await usageByBlock(prisma, ["b"], []);
    expect(pageWidget.groupBy).toHaveBeenCalledTimes(1);
    expect(denied.get("b")).toEqual({ templateCount: 0, pageCount: 0 });
  });

  it("filters unauthorized page types before counting and paging owners, not placements", async () => {
    const page = {
      count: vi.fn().mockResolvedValue(11),
      findMany: vi.fn().mockResolvedValue([
        {
          id: "page_1",
          titleEn: "Home",
          titleAr: "الرئيسية",
          purpose: "HOME",
          status: "DRAFT",
          widgets: [{ status: "ACTIVE" }, { status: "DRAFT" }]
        }
      ])
    };
    const prisma = { page } as unknown as PrismaService;
    const result = await blockPageUsage(prisma, blockDefinitionId, { ...query, page: 20 }, [
      "pages.read"
    ]);
    const where = {
      widgets: { some: { blockDefinitionId } },
      purpose: { notIn: ["FEATURE_DETAIL", "BLOG_POST"] }
    };
    expect(page.count).toHaveBeenCalledWith({ where });
    expect(page.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, skip: 10, take: 10 })
    );
    expect(result.pagination.page).toBe(2);
    expect(result.items).toEqual([
      {
        id: "page_1",
        titleEn: "Home",
        titleAr: "الرئيسية",
        purpose: "HOME",
        status: "DRAFT",
        active: 1,
        hidden: 1
      }
    ]);
    await blockPageUsage(prisma, blockDefinitionId, query, [
      "pages.read",
      "features.read",
      "blog.read"
    ]);
    expect(page.count).toHaveBeenLastCalledWith({ where: { widgets: where.widgets } });
  });

  it("keeps archived templates visible and reports inactive sections separately", async () => {
    const template = {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([
        {
          nameEn: "Home",
          nameAr: "الرئيسية",
          id: "t1",
          status: "ARCHIVED",
          purpose: "HOME",
          sections: [{ status: "ARCHIVED" }]
        }
      ])
    };
    const result = await blockTemplateUsage(
      { template } as unknown as PrismaService,
      blockDefinitionId,
      query
    );
    expect(result.items).toEqual([
      {
        id: "t1",
        status: "ARCHIVED",
        purpose: "HOME",
        titleAr: "الرئيسية",
        titleEn: "Home",
        active: 0,
        hidden: 1
      }
    ]);
  });
});
