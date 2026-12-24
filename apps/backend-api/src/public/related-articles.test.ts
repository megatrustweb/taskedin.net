import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { PublicBlogQueryDto } from "./dto/public.dto.js";
import { PublicService } from "./public.service.js";

const pageId = "10000000-0000-4000-8000-000000000001";
const query = {
  pageId,
  pageSize: 1,
  page: 1,
  language: "ar",
  featuredLimit: 0,
  relatedLimit: 3
} as const;

function fixture(ids: string[], includeCurrent = true) {
  const page = (id: string) => ({ id, purpose: "BLOG_POST", parentId: null });
  const current = {
    id: "current",
    pageId,
    page: page(pageId),
    category: { id: "category" },
    tags: [{ tag: { id: "tag" } }],
    contentAr: "المحتوى",
    contentEn: "Body",
    seoJson: { title: "Article" }
  };
  const cards = ids.map((id) => ({
    id,
    pageId: id,
    page: page(id),
    tags: [],
    coverMediaId: "cover",
    contentAr: "محتوى خارج البطاقة",
    contentEn: "Not card content",
    seoJson: { title: "Not card SEO" }
  }));
  const db = {
    page: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          current.page,
          ...cards.map((row) => row.page),
          { ...page("unreachable"), parentId: "draft" }
        ])
    },
    blogPost: {
      count: vi.fn().mockResolvedValue(includeCurrent ? 1 : 0),
      findMany: vi
        .fn()
        .mockResolvedValueOnce(includeCurrent ? [current] : [])
        .mockResolvedValue(cards.reverse())
    },
    blogCategory: { findMany: vi.fn().mockResolvedValue([]) },
    blogTag: { findMany: vi.fn().mockResolvedValue([]) },
    mediaFile: { findMany: vi.fn().mockResolvedValue([]) },
    $queryRaw: vi.fn().mockResolvedValue(ids.map((id) => ({ id })))
  };
  return {
    db,
    service: new PublicService(db as never, {} as never, {} as never, {} as never, {} as never)
  };
}

describe("related article projection", () => {
  it("accepts only the fixed limit and requires a detail Page", async () => {
    const pipe = strictValidationPipe(PublicBlogQueryDto);
    const parse = (fields: object) => pipe.transform(fields, { type: "query" });
    await expect(parse({ pageId, relatedLimit: "3" })).resolves.toMatchObject({
      pageId,
      relatedLimit: 3
    });
    for (const fields of [
      { relatedLimit: 3 },
      { pageId, relatedLimit: "6" },
      { pageId, relatedLimit: "x" }
    ]) {
      await expect(parse(fields)).rejects.toMatchObject({ status: 400 });
    }
  });

  it.each([[], ["one"], ["two", "one"], ["three", "one", "two"]].map((ids) => ({ ids })))(
    "keeps the current article separate from a ranked batch of $ids",
    async ({ ids }) => {
      const { db, service } = fixture(ids);
      const result = await service.blog(query);
      expect(result.items).toMatchObject([
        { id: "current", contentEn: "Body", seoJson: { title: "Article" } }
      ]);
      expect(result.relatedItems?.map((item) => item.id)).toEqual(ids);
      expect(result.pagination.totalItems).toBe(1);
      expect(db.$queryRaw.mock.calls[0]?.[0].values).toEqual([
        "category",
        ["tag"],
        "current",
        pageId,
        [pageId, ...ids]
      ]);
      if (!ids.length) {
        expect(db.blogPost.findMany).toHaveBeenCalledTimes(1);
        expect(db.mediaFile.findMany).not.toHaveBeenCalled();
        return;
      }
      expect(db.blogPost.findMany.mock.calls[1]?.[0]).toMatchObject({
        where: {
          id: { in: ids, not: "current" },
          status: "PUBLISHED",
          pageId: { in: [pageId, ...ids], not: pageId },
          page: { is: { status: "PUBLISHED", purpose: "BLOG_POST" } }
        },
        take: 3
      });
      expect(db.mediaFile.findMany).toHaveBeenCalledTimes(1);
      expect(db.mediaFile.findMany.mock.calls[0]?.[0].where.id.in).toEqual(["cover"]);
      for (const card of result.relatedItems ?? []) {
        expect(card).not.toHaveProperty("contentEn");
        expect(card).not.toHaveProperty("seoJson");
      }
    }
  );

  it("does no ranking for missing articles or existing clients", async () => {
    const missing = fixture([], false);
    await expect(missing.service.blog(query)).resolves.toMatchObject({
      items: [],
      relatedItems: []
    });
    expect(missing.db.$queryRaw).not.toHaveBeenCalled();
    const previous = fixture([]);
    const result = await previous.service.blog({ ...query, relatedLimit: undefined });
    expect(result).not.toHaveProperty("relatedItems");
    expect(previous.db.$queryRaw).not.toHaveBeenCalled();
  });
});
