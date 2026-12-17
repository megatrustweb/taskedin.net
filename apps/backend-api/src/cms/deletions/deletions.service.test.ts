import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../../audit/audit.service.js";
import { PublicReadCacheService } from "../../common/cache/public-read-cache.service.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { ConfirmDeletionDto } from "./deletion.dto.js";
import { checkMode } from "./deletion-execute.js";
import { lockDestinations } from "./deletion-lock.js";
import { canRemovePage, type PageRow, type Subject, type Tx } from "./deletion-subject.js";
import { DeletionsService } from "./deletions.service.js";
import { referenceMatcher } from "./reference-matcher.js";

const id = "6d50d77b-5005-415c-9750-46ff63da4b16";
const request = { id, kind: "blogCategory", mode: "move", token: "a".repeat(64) } as const;
const post: PageRow = {
  id,
  parentId: "index",
  purpose: "BLOG_POST",
  slugAr: "تحليل",
  slugEn: "analysis",
  titleAr: "مقال",
  titleEn: "Post",
  version: 1,
  status: "PUBLISHED",
  scheduledAt: null,
  updatedAt: new Date()
};
const index: PageRow = {
  ...post,
  id: "index",
  purpose: "BLOG_INDEX",
  parentId: null,
  slugAr: "المدونة",
  slugEn: "blogs"
};
const subject: Subject = {
  owner: undefined,
  allPages: [index, post],
  pages: [post],
  pageIds: new Set([post.id]),
  features: [],
  posts: [{ ...post, id: "post", pageId: id }],
  taxonomy: { id: "category", slugAr: "أعمال", slugEn: "work", updatedAt: new Date() },
  assigned: [{ kind: "blog", id: "post", pageId: id, titleAr: "مقال", titleEn: "Post" }],
  canDelete: true,
  canCascade: true
};

describe("safe deletion contracts", () => {
  it("only accepts page or taxonomy targets and explicit modes and tokens", async () => {
    expect(
      await validate(
        plainToInstance(ConfirmDeletionDto, {
          ...request,
          targetId: "59c67bb0-d405-43c9-80b7-6e96ba1ff041"
        })
      )
    ).toEqual([]);
    for (const kind of ["template", "block", "feature", "blog"]) {
      expect(
        await validate(
          plainToInstance(ConfirmDeletionDto, {
            ...request,
            kind,
            mode: "force",
            token: "bad",
            targetId: null
          })
        )
      ).toHaveLength(4);
    }
  });
  it("enforces write access before opening a transaction", () => {
    const $transaction = vi.fn();
    const service = new DeletionsService(
      { $transaction } as unknown as PrismaService,
      {} as AuditService,
      new PublicReadCacheService()
    );
    expect(() =>
      service.preview(request, { id: "actor", permissions: ["pages.write", "blog.read"] })
    ).toThrow();
    expect($transaction).not.toHaveBeenCalled();
  });
  it.each([
    ["BLOG_POST", "blog"],
    ["FEATURE_DETAIL", "features"]
  ] as const)(
    "checks domain permissions for draft, published and scheduled %s",
    (purpose, domain) => {
      const base = ["pages.write", "pages.delete", domain + ".write", domain + ".delete"];
      expect(canRemovePage({ ...post, purpose, status: "DRAFT" }, base)).toBe(true);
      expect(canRemovePage({ ...post, purpose }, [...base, "pages.publish"])).toBe(false);
      expect(
        canRemovePage({ ...post, purpose, status: "DRAFT", scheduledAt: new Date() }, base)
      ).toBe(false);
      expect(
        canRemovePage({ ...post, purpose }, [...base, "pages.publish", domain + ".publish"])
      ).toBe(true);
    }
  );
  it("rejects unused-only deletes on assigned items, invalid moves, blocked targets, and unauthorized cascades", () => {
    expect(() => checkMode({ ...request, mode: "delete" }, subject, false, false)).toThrow();
    expect(() => checkMode(request, subject, false, false)).toThrow();
    expect(() => checkMode({ ...request, targetId: id }, subject, false, false)).toThrow();
    expect(() =>
      checkMode({ ...request, mode: "unassign", targetId: "target" }, subject, false, false)
    ).toThrow();
    expect(() => checkMode({ ...request, mode: "unassign" }, subject, true, false)).toThrow();
    expect(() => checkMode({ ...request, mode: "cascade" }, subject, false, true)).toThrow();
    expect(() =>
      checkMode({ ...request, mode: "cascade" }, { ...subject, canCascade: false }, false, false)
    ).toThrow();
    expect(() => checkMode({ ...request, targetId: "other" }, subject, false, true)).not.toThrow();
  });
  it("matches complete IDs and same-origin Arabic, English, aliased, rich text and filter links", () => {
    const matches = referenceMatcher(
      { ...request, id: "category" },
      subject,
      [{ aliasPageId: id, sourcePath: "/archive/item" }],
      { defaultLanguage: "EN", siteUrl: "https://site.test" },
      []
    );
    for (const value of [
      { selectedBlogPostIds: ["post"] },
      { nested: { actions: [{ pageId: id }] } },
      "[View](/archive/item#more)",
      '<a href="https://site.test/blogs/analysis/?x=1">link</a>',
      encodeURI("/ar/المدونة/تحليل"),
      "/en/blogs/analysis"
    ])
      expect(matches(value)).toEqual({ item: true, taxonomy: false });
    for (const value of [
      { filterCategoryIds: ["category"] },
      "/blogs?category=work",
      encodeURI("/ar/المدونة?category=أعمال")
    ])
      expect(matches(value)).toEqual({ item: false, taxonomy: true });
    expect(
      matches(
        "https://other.test/blogs/analysis",
        "/blogs/analysis-new",
        id + "-2",
        "/blogs?tag=work",
        "/ignored?category=work"
      )
    ).toEqual({ item: false, taxonomy: false });
  });
  it("reports NOWAIT conflicts without leaking database errors", async () => {
    const $executeRaw = vi.fn().mockRejectedValue({ code: "P2010", meta: { code: "55P03" } });
    await expect(lockDestinations({ $executeRaw } as unknown as Tx)).rejects.toMatchObject({
      status: 409,
      response: { code: "DELETION_BUSY" }
    });
  });
});
