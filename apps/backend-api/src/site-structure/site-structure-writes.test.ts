import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { plainToInstance } from "class-transformer";
import { UpdateNavigationItemDto } from "../navigation/dto/navigation.dto.js";
import { NavigationController } from "../navigation/navigation.controller.js";
import { FooterController } from "../footer/footer.controller.js";

const item = {
  id: "a",
  labelAr: "الرئيسية",
  labelEn: "Home",
  pageId: null,
  externalLinkId: null,
  url: "/",
  parentId: null,
  ordering: 0,
  version: 2,
  visibleInAr: true,
  visibleInEn: true,
  metadata: null
};
const content = { links: [{ label: "Privacy", url: "/privacy-policy" }], placement: "policy" };

function harness() {
  const navigationItem = {
    findMany: vi.fn().mockResolvedValue([item, { ...item, id: "b", parentId: "a", ordering: 1 }]),
    findUnique: vi.fn().mockResolvedValue(item),
    findUniqueOrThrow: vi.fn().mockResolvedValue(item),
    create: vi.fn().mockResolvedValue(item),
    update: vi.fn().mockResolvedValue(item),
    updateMany: vi.fn().mockResolvedValue({ count: 1 })
  };
  const footerSection = {
    findMany: vi.fn().mockResolvedValue([{ ...item, contentAr: content, contentEn: content }]),
    findUnique: vi.fn().mockResolvedValue({ ...item, contentAr: content, contentEn: content }),
    create: vi.fn().mockResolvedValue(item),
    update: vi.fn().mockResolvedValue(item),
    updateMany: vi.fn().mockResolvedValue({ count: 1 })
  };
  const prisma = {
    navigationItem,
    footerSection,
    page: { findUnique: vi.fn().mockResolvedValue({ id: "page" }) },
    externalLink: { findUnique: vi.fn().mockResolvedValue({ id: "external" }) },
    $transaction: vi.fn(async (work) =>
      typeof work === "function" ? work(prisma) : Promise.all(work)
    )
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit" }) };
  const cache = { invalidate: vi.fn() };
  const args = [prisma, audit, cache] as unknown as ConstructorParameters<
    typeof NavigationController
  >;
  return {
    prisma,
    audit,
    cache,
    navigation: new NavigationController(...args),
    footer: new FooterController(
      ...(args as unknown as ConstructorParameters<typeof FooterController>)
    )
  };
}

describe("site structure write contracts", () => {
  it("keeps a destination and parent when runtime DTO fields are omitted", async () => {
    const { navigation } = harness();
    const dto = plainToInstance(UpdateNavigationItemDto, {
      labelAr: "تسمية جديدة",
      labelEn: "New label",
      expectedVersion: 2
    });
    await expect(navigation.update("a", dto)).resolves.toMatchObject({
      id: "a",
      url: "/",
      parentId: null
    });
  });
  it("rejects a stale navigation editor before any write or cache invalidation", async () => {
    const { navigation, prisma, cache, audit } = harness();
    await expect(
      navigation.update("a", { labelAr: "جديد", labelEn: "New", expectedVersion: 1 } as never)
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.navigationItem.update).not.toHaveBeenCalled();
    expect(prisma.navigationItem.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("rejects moving a navigation parent beneath its descendant", async () => {
    const { navigation, prisma } = harness();
    await expect(
      navigation.update("a", {
        labelAr: "جديد",
        labelEn: "New",
        parentId: "b",
        expectedVersion: 2
      } as never)
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.navigationItem.updateMany).not.toHaveBeenCalled();
  });

  it("rejects duplicate reorder identities rather than silently updating one row twice", async () => {
    const { navigation, cache, audit } = harness();
    await expect(
      navigation.reorder({
        items: [
          { id: "a", ordering: 0, expectedVersion: 2 },
          { id: "a", ordering: 1, expectedVersion: 2 }
        ]
      } as never)
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("rejects executable footer content before persistence", async () => {
    const { footer, prisma } = harness();
    await expect(
      footer.create({ contentAr: { script: "alert(1)" }, contentEn: { links: [] } })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.footerSection.create).not.toHaveBeenCalled();
  });

  it("rejects a stale footer editor without overwriting independently authored content", async () => {
    const { footer, prisma } = harness();
    await expect(
      footer.update("a", { contentAr: content, contentEn: content, expectedVersion: 1 } as never)
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.footerSection.updateMany).not.toHaveBeenCalled();
  });

  it("rejects new footer navigation references that do not exist", async () => {
    const { footer, prisma } = harness();
    prisma.navigationItem.findUnique.mockResolvedValueOnce(null as never);
    await expect(
      footer.create({
        contentAr: {
          version: 1,
          navigationGroups: [
            {
              id: "group",
              title: { ar: "روابط", en: "Links" },
              items: [
                { id: "link", label: { ar: "رابط", en: "Link" }, navigationItemId: "missing" }
              ]
            }
          ]
        },
        contentEn: { links: [] }
      })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.footerSection.create).not.toHaveBeenCalled();
  });
});
