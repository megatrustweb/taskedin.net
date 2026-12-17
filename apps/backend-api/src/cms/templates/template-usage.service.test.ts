import { describe, expect, it, vi } from "vitest";

import { TemplateUsageService } from "./template-usage.service.js";

const templateId = "11111111-1111-4111-8111-111111111111";

describe("TemplateUsageService", () => {
  it("unions direct and section lineage into distinct page dependencies", async () => {
    const prisma = {
      page: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([{ id: "page_1" }, { id: "page_2" }])
          .mockResolvedValueOnce([
            {
              id: "page_1",
              titleAr: "الرئيسية",
              titleEn: "Home",
              compositionMode: "TEMPLATE",
              status: "PUBLISHED"
            },
            {
              id: "page_2",
              titleAr: "من نحن",
              titleEn: "About",
              compositionMode: "CUSTOM",
              status: "DRAFT"
            },
            {
              id: "page_3",
              titleAr: "صفحة",
              titleEn: "Page",
              compositionMode: "CUSTOM",
              status: "DRAFT"
            }
          ])
      },
      pageWidget: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ pageId: "page_1" }, { pageId: "page_3" }, { pageId: "page_3" }])
      }
    };
    const service = new TemplateUsageService(
      prisma as unknown as ConstructorParameters<typeof TemplateUsageService>[0]
    );

    const result = await service.dependencies(templateId);

    expect(result.pageCount).toBe(3);
    expect(result.pages.map((page) => page.id)).toEqual(["page_1", "page_2", "page_3"]);
    expect(prisma.page.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { id: { in: ["page_1", "page_2", "page_3"] } }, take: 100 })
    );
  });

  it("calculates distinct bulk counts without one query per template", async () => {
    const prisma = {
      page: {
        findMany: vi.fn().mockResolvedValue([
          { id: "page_1", sourceTemplateId: "template_1" },
          { id: "page_2", sourceTemplateId: "template_1" }
        ])
      },
      pageWidget: {
        findMany: vi.fn().mockResolvedValue([
          { pageId: "page_2", sourceTemplateId: "template_1" },
          { pageId: "page_3", sourceTemplateId: "template_2" },
          { pageId: "page_3", sourceTemplateId: "template_2" }
        ])
      }
    };
    const service = new TemplateUsageService(
      prisma as unknown as ConstructorParameters<typeof TemplateUsageService>[0]
    );

    await expect(service.counts(["template_1", "template_2"])).resolves.toEqual(
      new Map([
        ["template_1", 2],
        ["template_2", 1]
      ])
    );
    expect(prisma.page.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.pageWidget.findMany).toHaveBeenCalledTimes(1);
  });
});
