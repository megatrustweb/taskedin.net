import "reflect-metadata";
import { ConflictException, ForbiddenException } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedStaff } from "../../common/decorators/current-staff.decorator.js";
import { EditorialService } from "../editorial/editorial.service.js";
import { PagesService } from "./pages.service.js";

const publishedAt = "2023-08-18T19:30:00+03:00";
const date = new Date("2023-08-18T16:30:00Z");
const now = new Date("2025-02-18T13:37:00Z");
const metadata = { titleAr: "المقال", titleEn: "Post", slugAr: "مقال", slugEn: "post" };
const owner = { ownerType: "page", ownerId: "page" } as const;
const actor = {
  id: "editor",
  permissions: ["pages.publish", "blog.publish"]
} as AuthenticatedStaff;
const draft = { ownerVersion: 1, draftVersion: 0, intent: "draft" as const };

function harness(status = "DRAFT", existing: Date | null = null) {
  const page = {
    id: owner.ownerId,
    purpose: "BLOG_POST",
    status,
    version: 1,
    ...metadata,
    publishedAt: existing,
    blogPost: { publishedAt: existing }
  };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([page]),
    $executeRaw: vi.fn(),
    editorialDraft: { findUnique: vi.fn(), upsert: vi.fn(), delete: vi.fn() },
    mediaFile: { findFirst: vi.fn() },
    page: {
      findUnique: vi.fn().mockResolvedValue(page),
      findUniqueOrThrow: vi.fn().mockResolvedValue(page),
      findMany: vi.fn().mockResolvedValue([page]),
      create: vi.fn(({ data }) => ({ ...page, ...data })),
      update: vi.fn(({ data }) => ({ ...page, ...data })),
      updateMany: vi.fn(({ where }) => ({ count: where.OR?.length ?? 1 }))
    },
    blogPost: { upsert: vi.fn().mockResolvedValue({ id: "post" }), updateMany: vi.fn() }
  };
  const db = {
    $transaction: vi.fn(async (callback) => callback(tx)),
    page: { findFirst: vi.fn() },
    template: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ status: "ACTIVE", purpose: "BLOG_POST", sections: [] })
    }
  };
  const publication = { validateMany: vi.fn() };
  const audit = { write: vi.fn() };
  const cache = { invalidate: vi.fn() };
  const pages = new PagesService(
    db as never,
    {} as never,
    publication as never,
    {} as never,
    audit as never,
    cache as never
  );
  const editorial = new EditorialService(
    db as never,
    audit as never,
    publication as never,
    {} as never,
    {} as never,
    cache as never
  );
  return { page, tx, pages, editorial, cache, audit };
}

describe("Blog publication date lifecycle", () => {
  afterEach(() => vi.useRealTimers());

  it("creates a private dated article and does not publish or schedule it", async () => {
    const { pages, tx } = harness();
    tx.page.findMany.mockResolvedValue([{ id: "index" }]);
    await pages.createEditorial({ scope: "blogs", input: { ...metadata, publishedAt } }, actor.id);
    const { data } = tx.page.create.mock.calls[0]![0];
    expect(data.publishedAt).toEqual(date);
    expect(data).not.toHaveProperty("status");
    expect(data).not.toHaveProperty("scheduledAt");
    expect(tx.blogPost.upsert.mock.calls[0]?.[0].create).toMatchObject({
      publishedAt: date,
      status: "DRAFT"
    });
  });

  it("edits both dates in the versioned settings transaction and preserves them on omission", async () => {
    const { pages, tx, page } = harness("PUBLISHED", now);
    for (const value of [publishedAt, undefined]) {
      await pages.editBlogTaxonomy(page.id, { expectedVersion: 1, publishedAt: value }, actor.id);
      expect(tx.page.updateMany.mock.lastCall?.[0]).toMatchObject({
        where: { id: page.id, version: 1 },
        data: { publishedAt: date, version: { increment: 1 } }
      });
      expect(tx.blogPost.upsert.mock.lastCall?.[0]).toMatchObject({
        update: { publishedAt: date },
        create: { publishedAt: date }
      });
      page.blogPost.publishedAt = date;
    }
  });

  it("keeps a manual date on an unpublished draft, then respects it when publishing", async () => {
    const { editorial, page, tx } = harness();
    await editorial.save(owner, { ...draft, blog: { publishedAt } }, actor);
    expect(tx.page.update.mock.lastCall?.[0].data).toMatchObject({ publishedAt: date });
    expect(tx.page.update.mock.lastCall?.[0].data).not.toHaveProperty("scheduledAt");
    expect(tx.blogPost.updateMany.mock.lastCall?.[0].data).toMatchObject({ publishedAt: date });
    page.publishedAt = date;
    page.blogPost.publishedAt = date;
    await editorial.save(owner, { ...draft, intent: "publish" }, actor);
    const expected = { publishedAt: date, status: "PUBLISHED", scheduledAt: null };
    expect(tx.page.update.mock.lastCall?.[0].data).toMatchObject(expected);
    expect(tx.blogPost.updateMany.mock.lastCall?.[0].data).toMatchObject(expected);
  });

  it("isolates a changed date on a live article until authorized editorial publication", async () => {
    const { editorial, tx, cache } = harness("PUBLISHED", now);
    const blog = { publishedAt };
    await editorial.save(owner, { ...draft, blog }, actor);
    expect(tx.$executeRaw.mock.lastCall?.[0][0]).toContain("ROLLBACK TO SAVEPOINT");
    expect(tx.editorialDraft.upsert.mock.lastCall?.[0].create.payload).toMatchObject({ blog });
    expect(cache.invalidate).not.toHaveBeenCalled();
    tx.editorialDraft.findUnique.mockResolvedValue({ id: "working", version: 1, ownerVersion: 1 });
    const changes = {
      ...draft,
      draftId: "working",
      draftVersion: 1,
      intent: "publish" as const,
      blog
    };
    await expect(
      editorial.save(owner, changes, { ...actor, permissions: ["pages.publish"] })
    ).rejects.toThrow(ForbiddenException);
    await editorial.save(owner, changes, actor);
    expect(tx.page.update.mock.lastCall?.[0].data).toMatchObject({
      publishedAt: date,
      status: "PUBLISHED"
    });
    expect(tx.blogPost.updateMany.mock.lastCall?.[0].data).toMatchObject({
      publishedAt: date,
      status: "PUBLISHED"
    });
    expect(cache.invalidate).toHaveBeenCalledOnce();
  });

  it("retains synchronized dates through unpublishing and republishing", async () => {
    const { pages, tx, page } = harness("PUBLISHED", date);
    await pages.unpublish(page.id, actor.id, actor.permissions);
    await pages.publish(page.id, actor.id, actor.permissions);
    for (const model of [tx.page, tx.blogPost]) {
      expect(model.updateMany.mock.calls.map(([args]) => args.data.publishedAt)).toEqual([
        undefined,
        undefined
      ]);
    }
  });

  it("dates first publishes together, keeps existing dates and reconciles older pairs in a mixed batch", async () => {
    vi.useFakeTimers({ now });
    const { pages, tx, page } = harness("DRAFT", date);
    tx.page.findMany.mockResolvedValue([
      page,
      { ...page, id: "old", publishedAt: now },
      { ...page, id: "new", publishedAt: null, blogPost: { publishedAt: null } },
      { ...page, id: "general", purpose: "HOME", blogPost: null }
    ]);
    const ids = [page.id, "old", "new", "general"];
    expect(
      await pages.bulkStatus({ ids, status: "PUBLISHED" }, actor.id, actor.permissions)
    ).toEqual({ updatedCount: 4 });
    expect(tx.page.updateMany.mock.calls.map(([args]) => args.data.publishedAt)).toEqual([
      undefined,
      date,
      now
    ]);
    expect(
      tx.blogPost.updateMany.mock.calls.map(([args]) => [
        args.where.pageId.in,
        args.data.publishedAt
      ])
    ).toEqual([
      [[page.id], undefined],
      [["old"], date],
      [["new"], now]
    ]);
  });

  it("blocks stale and unauthorized publication before changing the article", async () => {
    const { pages, tx, page, audit, cache } = harness();
    await expect(pages.publish(page.id, actor.id, ["pages.publish"])).rejects.toThrow(
      ForbiddenException
    );
    tx.page.updateMany.mockReturnValue({ count: 0 });
    await expect(pages.publish(page.id, actor.id, actor.permissions)).rejects.toThrow(
      ConflictException
    );
    await expect(
      pages.editBlogTaxonomy(page.id, { expectedVersion: 1, publishedAt })
    ).rejects.toThrow(ConflictException);
    expect(tx.blogPost.upsert).not.toHaveBeenCalled();
    expect(tx.blogPost.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });
});
