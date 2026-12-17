import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { PublicCustomCodeService } from "./public-custom-code.service.js";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const pageId = "22222222-2222-4222-8222-222222222222";

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: pageWidgetId,
    status: "ACTIVE",
    contentAr: { version: 1, html: "<p>AR_ONLY_MARKER</p>", frameTitle: "محتوى مخصص" },
    contentEn: { version: 1, html: "<p>EN_ONLY_MARKER</p>", frameTitle: "Custom content" },
    config: {
      version: 1,
      css: ".card { color: red; }",
      javascript: "document.body.dataset.ready = 'yes';",
      javascriptEnabled: true,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    },
    widgetDefinition: { key: "custom_code", status: "ACTIVE" },
    blockDefinition: {
      key: "global.custom_code.sandboxed",
      styleKey: "sandboxed",
      status: "ACTIVE"
    },
    page: { id: pageId, parentId: null, status: "PUBLISHED" },
    ...overrides
  };
}

function createHarness(section: Record<string, unknown> | null = row()) {
  const prisma = {
    pageWidget: { findUnique: vi.fn().mockResolvedValue(section) },
    page: {
      findMany: vi.fn().mockResolvedValue([{ id: pageId, parentId: null, status: "PUBLISHED" }])
    }
  };
  const service = new PublicCustomCodeService(
    prisma as unknown as ConstructorParameters<typeof PublicCustomCodeService>[0]
  );
  return { prisma, service };
}

describe("PublicCustomCodeService", () => {
  it("releases only the requested locale and shared validated source", async () => {
    const { prisma, service } = createHarness();

    const english = await service.resolve(pageWidgetId, "en");
    const arabic = await service.resolve(pageWidgetId, "ar");

    expect(english).toEqual({
      version: 1,
      pageWidgetId,
      language: "en",
      html: "<p>EN_ONLY_MARKER</p>",
      frameTitle: "Custom content",
      css: ".card { color: red; }",
      javascript: "document.body.dataset.ready = 'yes';",
      javascriptEnabled: true,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    });
    expect(JSON.stringify(english)).not.toContain("AR_ONLY_MARKER");
    expect(arabic.html).toBe("<p>AR_ONLY_MARKER</p>");
    expect(JSON.stringify(arabic)).not.toContain("EN_ONLY_MARKER");
    expect(prisma.pageWidget.findUnique).toHaveBeenCalledWith({
      where: { id: pageWidgetId },
      select: {
        id: true,
        status: true,
        contentAr: true,
        contentEn: true,
        config: true,
        widgetDefinition: { select: { key: true, status: true } },
        blockDefinition: { select: { key: true, styleKey: true, status: true } },
        page: { select: { id: true, parentId: true, status: true } }
      }
    });
    expect(prisma.page.findMany).toHaveBeenCalledWith({
      where: { status: "PUBLISHED" },
      select: { id: true, parentId: true }
    });
  });

  it.each([
    ["missing Section", null],
    ["hidden Section", row({ status: "DRAFT" })],
    ["unpublished Page", row({ page: { id: pageId, parentId: null, status: "DRAFT" } })],
    ["inactive renderer", row({ widgetDefinition: { key: "custom_code", status: "ARCHIVED" } })],
    ["wrong renderer", row({ widgetDefinition: { key: "rich_text", status: "ACTIVE" } })],
    [
      "inactive Block",
      row({
        blockDefinition: {
          key: "global.custom_code.sandboxed",
          styleKey: "sandboxed",
          status: "ARCHIVED"
        }
      })
    ],
    [
      "wrong global Block",
      row({
        blockDefinition: {
          key: "home.custom_code.sandboxed",
          styleKey: "sandboxed",
          status: "ACTIVE"
        }
      })
    ],
    [
      "wrong preset",
      row({
        blockDefinition: {
          key: "global.custom_code.sandboxed",
          styleKey: "unsafe",
          status: "ACTIVE"
        }
      })
    ],
    ["malformed stored JSON", row({ config: { version: 999 } })],
    [
      "policy-invalid source",
      row({
        contentEn: {
          version: 1,
          html: '<img src="https://secret-source-marker.example/pixel.png">',
          frameTitle: "Custom"
        }
      })
    ]
  ])("fails closed for %s", async (_label, section) => {
    const { service } = createHarness(section);

    try {
      await service.resolve(pageWidgetId, "en");
      throw new Error("Expected source release rejection.");
    } catch (error) {
      expect(error).toBeInstanceOf(NotFoundException);
      expect(JSON.stringify((error as NotFoundException).getResponse())).not.toContain(
        "secret-source-marker"
      );
    }
  });

  it("rejects an unreachable Page whose published parent is absent", async () => {
    const { prisma, service } = createHarness(
      row({ page: { id: pageId, parentId: "draft-parent", status: "PUBLISHED" } })
    );
    prisma.page.findMany.mockResolvedValue([
      { id: pageId, parentId: "draft-parent", status: "PUBLISHED" }
    ]);

    await expect(service.resolve(pageWidgetId, "en")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects cyclic published ancestry", async () => {
    const { prisma, service } = createHarness(
      row({ page: { id: pageId, parentId: "cycle-parent", status: "PUBLISHED" } })
    );
    prisma.page.findMany.mockResolvedValue([
      { id: pageId, parentId: "cycle-parent" },
      { id: "cycle-parent", parentId: pageId }
    ]);

    await expect(service.resolve(pageWidgetId, "ar")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("maps database failures to a source-free 503", async () => {
    const { prisma, service } = createHarness();
    prisma.pageWidget.findUnique.mockRejectedValue(
      new Error("database error containing secret-source-marker")
    );

    try {
      await service.resolve(pageWidgetId, "en");
      throw new Error("Expected database failure.");
    } catch (error) {
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect((error as ServiceUnavailableException).getResponse()).toEqual({
        code: "CUSTOM_CODE_SOURCE_UNAVAILABLE",
        message: "Custom-code source is temporarily unavailable."
      });
      expect(JSON.stringify((error as ServiceUnavailableException).getResponse())).not.toContain(
        "secret-source-marker"
      );
    }
  });
});
