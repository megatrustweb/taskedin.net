import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@taskedin/database/client";
import { changedArabicPaths, preserveArabicPaths } from "./arabic-page-aliases.js";
import { validatePageArtwork } from "./page-assets.js";

const previous = {
  id: "blog",
  parentId: null,
  status: "PUBLISHED",
  purpose: "BLOG_INDEX",
  slugAr: "blogs"
} as const;
const page = { ...previous, slugAr: "المدونة" };
const child = {
  ...previous,
  id: "post",
  slugAr: "مقال",
  parentId: page.id,
  purpose: "BLOG_POST"
} as const;
describe("published Arabic page paths", () => {
  it("covers articles and explicit locale links without renaming the home or fallback", () => {
    expect(
      changedArabicPaths(
        [
          page,
          child,
          { ...page, id: "x", purpose: "NOT_FOUND" },
          { ...page, id: "d", status: "DRAFT" }
        ],
        previous,
        true
      )
    ).toEqual([
      {
        id: "blog",
        from: ["/blogs", "/ar/blogs"],
        to: ["/المدونة", "/ar/المدونة"],
        targetPath: "/المدونة"
      },
      {
        id: "post",
        from: ["/blogs/مقال", "/ar/blogs/مقال"],
        to: ["/المدونة/مقال", "/ar/المدونة/مقال"],
        targetPath: "/المدونة/مقال"
      }
    ]);
    expect(changedArabicPaths([page], previous, false)).toEqual([
      { id: "blog", from: ["/ar/blogs"], to: ["/ar/المدونة"], targetPath: "/ar/المدونة" }
    ]);
    expect(
      changedArabicPaths([{ ...page, purpose: "HOME" }], { ...previous, purpose: "HOME" }, true)
    ).toEqual([]);
  });
  it("retargets a page's prior aliases and never replaces editorial redirects", async () => {
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([{ sourcePath: "/المدونة", aliasPageId: null }])
      .mockResolvedValueOnce([{ sourcePath: "/المدونة", aliasPageId: page.id }]);
    const redirects = { findMany, updateMany: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() };
    const tx = {
      siteSettings: { findUnique: async () => ({ defaultLanguage: "AR" }) },
      page: { findMany: async () => [page] },
      publicRedirect: redirects
    } as unknown as Prisma.TransactionClient;
    await expect(preserveArabicPaths(tx, previous, page)).rejects.toThrow();
    expect(redirects.deleteMany).not.toHaveBeenCalled();
    await preserveArabicPaths(tx, previous, page);
    expect(redirects.deleteMany).toHaveBeenCalledWith({
      where: {
        aliasPageId: "blog",
        language: "AR",
        sourcePath: { in: ["/المدونة", "/ar/المدونة"] }
      }
    });
    expect(redirects.updateMany).toHaveBeenCalledWith({
      where: { aliasPageId: "blog", language: "AR" },
      data: { targetPath: "/المدونة" }
    });
  });
  it("rejects unavailable images in either field and allows a shared image", async () => {
    const tx = {
      mediaFile: { findMany: async () => [{ id: "logo" }] }
    } as unknown as Prisma.TransactionClient;
    const metadata = {
      titleAr: "أ",
      titleEn: "A",
      slugAr: "أ",
      slugEn: "a",
      seo: { imageMediaId: "logo" },
      openGraph: { imageMediaId: "logo" }
    };
    await expect(validatePageArtwork(tx, metadata)).resolves.toBeUndefined();
    for (const key of ["seo", "openGraph"])
      await expect(
        validatePageArtwork(tx, { ...metadata, [key]: { imageMediaId: "missing" } })
      ).rejects.toThrow("Select an available image");
  });
});
