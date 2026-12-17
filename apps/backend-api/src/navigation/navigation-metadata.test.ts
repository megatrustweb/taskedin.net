import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { NavigationController } from "./navigation.controller.js";
import { normalizeNavigationMetadata } from "./navigation-metadata.js";
import { PUBLIC_BOOTSTRAP_CACHE_KEY } from "../common/cache/public-read-cache.service.js";

function createHarness() {
  const prisma = {
    navigationItem: {
      create: vi.fn().mockResolvedValue({ id: "navigation_1" }),
      findMany: vi
        .fn()
        .mockResolvedValue([{ id: "navigation_1", parentId: null, ordering: 0, version: 1 }]),
      findUnique: vi
        .fn()
        .mockResolvedValue({ id: "navigation_1", parentId: null, url: "/features", version: 1 }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "navigation_1" }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    page: { findUnique: vi.fn().mockResolvedValue({ id: "page_features" }) },
    $transaction: vi.fn(async (work) => work(prisma))
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const cache = { invalidate: vi.fn() };
  const controller = new NavigationController(
    prisma as unknown as ConstructorParameters<typeof NavigationController>[0],
    audit as unknown as ConstructorParameters<typeof NavigationController>[1],
    cache as unknown as ConstructorParameters<typeof NavigationController>[2]
  );

  return { audit, cache, controller, prisma };
}

const validMetadata = {
  presentation: "megaMenu" as const,
  columns: 3,
  featuredMediaId: "media_featured",
  iconMediaId: "media_icon",
  badge: { ar: "جديد", en: "New" }
};

describe("normalizeNavigationMetadata", () => {
  it("normalizes approved mega-menu layout and media fields", () => {
    expect(normalizeNavigationMetadata(validMetadata)).toEqual({
      version: 1,
      presentation: "megaMenu",
      columns: 3,
      featuredMediaId: "media_featured",
      iconMediaId: "media_icon",
      badge: { ar: "جديد", en: "New" }
    });
  });

  it.each([
    ["raw HTML", { html: "<div>unsafe</div>" }],
    ["raw CSS", { css: ".menu { position: fixed; }" }],
    ["style data", { style: { color: "red" } }],
    ["script data", { script: "alert(1)" }],
    ["event-like data", { onClick: "runUnsafeCode()" }],
    ["unknown fields", { presentation: "megaMenu", animationName: "custom" }]
  ])("rejects %s", (_label, metadata) => {
    expect(() => normalizeNavigationMetadata(metadata)).toThrow(BadRequestException);
  });
});

describe("NavigationController metadata writes", () => {
  it("normalizes metadata before create while preserving existing navigation fields", async () => {
    const { cache, controller, prisma } = createHarness();

    await controller.create(
      {
        labelAr: "الميزات",
        labelEn: "Features",
        pageId: "page_features",
        url: "/features",
        metadata: validMetadata
      },
      { id: "staff_1" } as never
    );

    expect(prisma.navigationItem.create).toHaveBeenCalledWith({
      data: {
        labelAr: "الميزات",
        labelEn: "Features",
        pageId: "page_features",
        url: "/features",
        ordering: 1,
        metadata: { version: 1, ...validMetadata },
        createdById: "staff_1",
        updatedById: "staff_1"
      }
    });
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("rejects invalid metadata before update and audit writes", async () => {
    const { audit, cache, controller, prisma } = createHarness();

    await expect(
      controller.update(
        "navigation_1",
        {
          labelAr: "الميزات",
          labelEn: "Features",
          expectedVersion: 1,
          metadata: { presentation: "megaMenu", style: "position:fixed" }
        },
        { id: "staff_1" } as never
      )
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.navigationItem.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("omits metadata from partial update data when metadata is not provided", async () => {
    const { cache, controller, prisma } = createHarness();

    await controller.update(
      "navigation_1",
      { labelAr: "الميزات", labelEn: "Features", visibleInEn: false, expectedVersion: 1 },
      { id: "staff_1" } as never
    );

    expect(prisma.navigationItem.updateMany).toHaveBeenCalledWith({
      where: { id: "navigation_1", version: 1 },
      data: {
        labelAr: "الميزات",
        labelEn: "Features",
        visibleInEn: false,
        metadata: undefined,
        version: { increment: 1 },
        updatedById: "staff_1"
      }
    });
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("invalidates bootstrap only after a successful reorder and audit", async () => {
    const { audit, cache, controller } = createHarness();

    await controller.reorder({ items: [{ id: "navigation_1", ordering: 0, expectedVersion: 1 }] }, {
      id: "staff_1"
    } as never);

    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
    expect(cache.invalidate.mock.invocationCallOrder[0]).toBeGreaterThan(
      audit.write.mock.invocationCallOrder[0] ?? 0
    );
  });
});
