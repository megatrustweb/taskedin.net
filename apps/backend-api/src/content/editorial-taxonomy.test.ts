import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import { deletionDestinations } from "../cms/deletions/deletion-destinations.js";
import type { PrismaService } from "../database/prisma.service.js";
import {
  deleteUnusedEditorialTaxonomy,
  editorialTaxonomyDependencies
} from "./editorial-taxonomy.js";

vi.mock("../cms/deletions/deletion-destinations.js", () => ({
  deletionDestinations: vi.fn().mockResolvedValue({ blockers: [], cascadeBlockers: [] })
}));

function harness(references = false, exists = true) {
  const tx = {
    $executeRaw: vi.fn(),
    page: { findMany: vi.fn().mockResolvedValue([]) },
    pageWidget: { findFirst: vi.fn().mockResolvedValue(null) },
    templateSection: { findFirst: vi.fn().mockResolvedValue(null) },
    blockDefinition: { findFirst: vi.fn().mockResolvedValue(null) },
    $queryRaw: vi.fn().mockResolvedValue(exists ? [{ id: "record" }] : []),
    featureCategory: { deleteMany: vi.fn().mockResolvedValue({ count: references ? 0 : 1 }) },
    blogCategory: { deleteMany: vi.fn().mockResolvedValue({ count: references ? 0 : 1 }) },
    blogTag: { deleteMany: vi.fn().mockResolvedValue({ count: references ? 0 : 1 }) }
  };
  const db = { $transaction: vi.fn((work: (client: typeof tx) => unknown) => work(tx)) };
  const audit = { write: vi.fn() };
  return {
    tx,
    audit,
    remove: (kind: "featureCategory" | "blogCategory" | "blogTag") =>
      deleteUnusedEditorialTaxonomy(
        db as unknown as PrismaService,
        audit as unknown as AuditService,
        kind,
        "record",
        "staff"
      )
  };
}

describe("editorial taxonomy deletion", () => {
  const taxonomies = [
    ["featureCategory", "features", "FeatureCategory", "feature_category.delete"],
    ["blogCategory", "posts", "BlogCategory", "blog_category.delete"],
    ["blogTag", "posts", "BlogTag", "blog_tag.delete"]
  ] as const;

  it.each(taxonomies)(
    "locks and removes an unused %s with an audit",
    async (kind, relation, entityType, action) => {
      const { tx, audit, remove } = harness();
      await expect(remove(kind)).resolves.toEqual({ id: "record" });
      expect(tx.$queryRaw.mock.calls[0]?.[0].join(" ")).toContain("FOR UPDATE");
      expect(tx[kind].deleteMany).toHaveBeenCalledWith({
        where: { id: "record", [relation]: { none: {} } }
      });
      expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        tx[kind].deleteMany.mock.invocationCallOrder[0]!
      );
      expect(audit.write).toHaveBeenCalledWith(
        { actorId: "staff", action, entityType, entityId: "record" },
        tx
      );
    }
  );

  it.each(taxonomies)("rejects deletion of a linked %s", async (kind) => {
    const { audit, remove } = harness(true);
    await expect(remove(kind)).rejects.toMatchObject({
      status: 409,
      response: { code: "TAXONOMY_IN_USE" }
    });
    expect(audit.write).not.toHaveBeenCalled();
  });

  it.each(["pageWidget", "templateSection", "blockDefinition"] as const)(
    "protects a category only used in a %s card",
    async (owner) => {
      const { tx, audit, remove } = harness();
      tx[owner].findFirst.mockResolvedValueOnce({ id: "linked-card" });
      await expect(remove("featureCategory")).rejects.toMatchObject({
        status: 409,
        response: { code: "FEATURE_CATEGORY_IN_CARDS" }
      });
      expect(tx.featureCategory.deleteMany).not.toHaveBeenCalled();
      expect(audit.write).not.toHaveBeenCalled();
    }
  );

  it("keeps a tag used only in managed links through the legacy endpoint", async () => {
    const { tx, audit, remove } = harness();
    vi.mocked(deletionDestinations).mockResolvedValueOnce({
      blockers: [{ kind: "navigation", id: "link", titleEn: "Blog", titleAr: "المدونة" }],
      cascadeBlockers: []
    });
    await expect(remove("blogTag")).rejects.toMatchObject({ status: 409 });
    expect(tx.blogTag.deleteMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("returns not found for an already removed record", async () => {
    const { tx, audit, remove } = harness(false, false);
    await expect(remove("blogTag")).rejects.toMatchObject({ status: 404 });
    expect(tx.blogTag.deleteMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });
});

describe("editorial taxonomy dependencies", () => {
  const page = { id: "page", titleAr: "عنوان", titleEn: "Title", status: "DRAFT" };
  const article = { ...page, id: "article", pageId: null };

  it("returns linked features, blog posts, and tag assignments, including detached articles", async () => {
    const findFeatureCategory = vi.fn().mockResolvedValue({ features: [{ page }] });
    const findBlogCategory = vi.fn().mockResolvedValue({ posts: [article] });
    const findBlogTag = vi.fn().mockResolvedValue({ posts: [{ blogPost: article }] });
    const prisma = {
      featureCategory: { findUnique: findFeatureCategory },
      blogCategory: { findUnique: findBlogCategory },
      blogTag: { findUnique: findBlogTag }
    } as unknown as PrismaService;

    await expect(
      editorialTaxonomyDependencies(prisma, "featureCategory", "category")
    ).resolves.toEqual([{ ...page, pageId: page.id }]);
    await expect(
      editorialTaxonomyDependencies(prisma, "blogCategory", "category")
    ).resolves.toEqual([article]);
    await expect(editorialTaxonomyDependencies(prisma, "blogTag", "tag")).resolves.toEqual([
      article
    ]);
    findBlogTag.mockResolvedValueOnce({ posts: [] });
    await expect(editorialTaxonomyDependencies(prisma, "blogTag", "tag")).resolves.toEqual([]);
    findBlogTag.mockResolvedValueOnce(null);
    await expect(editorialTaxonomyDependencies(prisma, "blogTag", "missing")).rejects.toMatchObject(
      {
        status: 404
      }
    );
  });
});
