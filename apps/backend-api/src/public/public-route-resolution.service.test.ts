import { describe, expect, it, vi } from "vitest";
import { PublicRouteResolutionService } from "./public-route-resolution.service.js";

type RouteRow = {
  id: string;
  parentId: string | null;
  purpose: string;
  status: string;
  slugAr: string;
  slugEn: string;
};
const home: RouteRow = {
  id: "home",
  parentId: null,
  purpose: "HOME",
  status: "PUBLISHED",
  slugAr: "الرئيسية",
  slugEn: "home"
};
const parent = {
  id: "features",
  parentId: null,
  purpose: "FEATURES_INDEX",
  status: "PUBLISHED",
  slugAr: "المميزات",
  slugEn: "features"
};
const child = {
  id: "child",
  parentId: "features",
  purpose: "FEATURE_DETAIL",
  status: "PUBLISHED",
  slugAr: "مهام",
  slugEn: "tasks"
};
function fixture({
  pages = [home, parent, child],
  redirect = null,
  defaultLanguage = "AR",
  landingPageId
}: {
  pages?: (typeof home)[];
  redirect?: { targetPath: string; statusCode: number } | null;
  defaultLanguage?: string;
  landingPageId?: string;
} = {}) {
  const prisma = {
    siteSettings: {
      findUnique: vi.fn().mockResolvedValue({ defaultLanguage, settingsJson: { landingPageId } })
    },
    page: {
      findFirst: vi.fn(
        async ({
          where
        }: {
          select: Record<string, boolean>;
          where: {
            id?: string;
            status: string;
            purpose: string | { not?: string; notIn?: string[] };
            parentId?: string | null;
            slugAr?: string;
            slugEn?: string;
          };
        }) =>
          pages.find(
            (p) =>
              p.status === where.status &&
              (!where.id || p.id === where.id) &&
              (typeof where.purpose === "string"
                ? p.purpose === where.purpose
                : p.purpose !== where.purpose?.not && !where.purpose?.notIn?.includes(p.purpose)) &&
              (where.parentId === undefined || p.parentId === where.parentId) &&
              (where.slugAr === undefined || p.slugAr === where.slugAr) &&
              (where.slugEn === undefined || p.slugEn === where.slugEn)
          ) ?? null
      )
    },
    publicRedirect: { findFirst: vi.fn().mockResolvedValue(redirect) }
  };
  return { prisma, service: new PublicRouteResolutionService(prisma as never) };
}
describe("lightweight route resolution", () => {
  it("uses the selected published page at both roots while preserving the normal slug and query", async () => {
    const { service } = fixture({ landingPageId: "child" });
    expect(await service.resolve("/")).toEqual({
      kind: "redirect",
      targetPath: "/المميزات/مهام",
      statusCode: 307,
      preserveSearch: true
    });
    expect(await service.resolve("/en")).toMatchObject({
      kind: "redirect",
      targetPath: "/en/features/tasks"
    });
    expect(await service.resolve("/en/features/tasks")).toMatchObject({ kind: "found" });
    expect(
      await fixture({ landingPageId: "child", defaultLanguage: "EN" }).service.resolve("/")
    ).toMatchObject({ targetPath: "/features/tasks" });
  });
  it("falls back after a hidden ancestor, missing page or cycle", async () => {
    for (const pages of [[home, child], [home], [home, { ...child, parentId: "child" }]]) {
      expect(await fixture({ landingPageId: "child", pages }).service.resolve("/")).toMatchObject({
        kind: "found",
        pathname: "/"
      });
    }
  });
  it("prioritizes a managed redirect even when a published page exists", async () => {
    const { service } = fixture({ redirect: { targetPath: "/pricing", statusCode: 308 } });
    expect(await service.resolve("/features")).toEqual({
      kind: "redirect",
      targetPath: "/pricing",
      statusCode: 308
    });
  });
  it("finds published paths without loading sections/media or page content", async () => {
    const { service, prisma } = fixture();
    expect(await service.resolve("/en/features/tasks")).toEqual({
      kind: "found",
      pathname: "/en/features/tasks",
      language: "en"
    });
    const args = prisma.page.findFirst.mock.calls[0]?.[0];
    expect(args.where.status).toBe("PUBLISHED");
    expect(Object.keys(args.select)).toEqual(["id"]);
    expect(JSON.stringify(await service.resolve("/"))).not.toMatch(/widgets|media|title|staff/);
  });
  it("preserves hidden-ancestor and missing-path behavior", async () => {
    const { service } = fixture({ pages: [home, child] });
    expect(await service.resolve("/en/features/tasks")).toEqual({
      kind: "missing",
      language: "en"
    });
    expect(await service.resolve("/missing")).toEqual({ kind: "missing", language: "ar" });
  });
  it("resolves secondary-only unprefixed paths with a locale-aware temporary redirect", async () => {
    expect(await fixture().service.resolve("/features/tasks")).toEqual({
      kind: "redirect",
      targetPath: "/en/features/tasks",
      statusCode: 307,
      preserveSearch: true
    });
    expect(await fixture({ defaultLanguage: "EN" }).service.resolve("/المميزات/مهام")).toEqual({
      kind: "redirect",
      targetPath: "/ar/المميزات/مهام",
      statusCode: 307,
      preserveSearch: true
    });
  });
  it("decodes Arabic safely and never treats malformed encoding as a valid route", async () => {
    expect(await fixture().service.resolve("/" + encodeURIComponent("المميزات"))).toEqual({
      kind: "found",
      pathname: "/المميزات",
      language: "ar"
    });
    expect(await fixture().service.resolve("/broken%ZZ")).toEqual({
      kind: "missing",
      language: "ar"
    });
  });
  it("ignores unsafe managed destinations and surfaces database failures rather than fake 404s", async () => {
    const { service, prisma } = fixture({
      redirect: { targetPath: "//attacker.test", statusCode: 301 }
    });
    expect((await service.resolve("/")).kind).toBe("found");
    prisma.page.findFirst.mockRejectedValueOnce(new Error("database offline"));
    await expect(service.resolve("/")).rejects.toThrow("database offline");
  });
});
