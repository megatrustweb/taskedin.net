import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { PagePurpose } from "@taskedin/database/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { AuditService } from "../../audit/audit.service.js";
import { PublicReadCacheService } from "../../common/cache/public-read-cache.service.js";
import { deleteUnusedEditorialTaxonomy } from "../../content/editorial-taxonomy.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { DeletionSubjectDto, ConfirmDeletionDto } from "./deletion.dto.js";
import { DeletionsService } from "./deletions.service.js";

// Explicit opt-in, migrated disposable localhost database only. Cleanup never reads or
// removes by a content predicate, only by UUIDs allocated by this test run.
const selected = process.env.DELETION_FIXTURE_DATABASE;
describe.skipIf(!selected)("editorial deletion on PostgreSQL", { timeout: 20000 }, () => {
  let db: PrismaService;
  let audit: AuditService;
  let service: DeletionsService;
  const cache = new PublicReadCacheService();
  const ids: string[] = [];
  function allocate() {
    const value = randomUUID();
    ids.push(value);
    return value;
  }
  const actor = {
    id: allocate(),
    permissions: [
      "pages.read",
      "pages.write",
      "pages.delete",
      "features.delete",
      "blog.delete",
      "features.taxonomy.delete",
      "blog.taxonomy.delete",
      "pages.publish",
      "blog.write",
      "blog.publish",
      "features.write",
      "features.publish",
      "blocks.read",
      "templates.read",
      "navigation.read",
      "settings.read"
    ]
  };
  const roleId = allocate(),
    sourceTemplateId = allocate();
  const name = { nameEn: "QA", nameAr: "اختبار" };
  const title = { titleEn: "QA page", titleAr: "صفحة اختبار" };
  const where = (id: string) => ({ where: { id } });
  const slugs = (slug = allocate()) => ({ slugEn: slug, slugAr: "اختبار-" + slug });
  const category = () => ({ id: allocate(), ...name, ...slugs() });
  const page = (purpose: PagePurpose = "STANDARD") =>
    db.page.create({
      data: { id: allocate(), ...title, ...slugs(), purpose, sourceTemplateId }
    });
  async function submit(
    request: DeletionSubjectDto,
    mode: ConfirmDeletionDto["mode"],
    targetId?: string
  ) {
    const { token } = await service.preview(request, actor);
    return service.confirm({ ...request, token, mode, targetId }, actor);
  }
  let verified = false;
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!);
    if (
      !selected ||
      !/^taskedin_pageqa_\d+$/u.test(selected) ||
      url.protocol !== "postgresql:" ||
      url.hostname !== "localhost" ||
      url.port !== "5432" ||
      url.search ||
      url.hash ||
      url.pathname !== "/" + selected
    )
      throw new Error("Requires an isolated local page QA database.");
    db = new PrismaService({ datasourceUrl: url.href });
    const [current] = await db.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
    expect(current?.db).toBe(selected);
    verified = true;
    audit = new AuditService(db);
    service = new DeletionsService(db, audit, cache);
    await db.role.create({ data: { id: roleId, key: roleId, ...name } });
    await db.staffUser.create({
      data: {
        id: actor.id,
        roleId,
        email: actor.id + "@example.invalid",
        displayName: "QA",
        status: "DISABLED"
      }
    });
    await db.template.create({
      data: { id: sourceTemplateId, key: sourceTemplateId, ...name, purpose: "STANDARD" }
    });
  });
  afterAll(async () => {
    try {
      if (!verified) return;
      const own = { where: { id: { in: ids } } };
      await db.$transaction([
        db.navigationItem.deleteMany(own),
        db.publicRedirect.deleteMany(own),
        db.blogPost.deleteMany(own),
        db.page.deleteMany(own),
        db.featureCategory.deleteMany(own),
        db.blogCategory.deleteMany(own),
        db.blogTag.deleteMany(own),
        db.templateSection.deleteMany(own),
        db.template.deleteMany(own),
        db.blockDefinition.deleteMany(own),
        db.widgetDefinition.deleteMany(own),
        db.auditLog.deleteMany({ where: { actorId: actor.id } }),
        db.staffUser.deleteMany(where(actor.id)),
        db.role.deleteMany(where(roleId))
      ]);
    } finally {
      await db?.$disconnect();
    }
  });
  it("rejects an actor change and fails fast if a concurrent edit owns a write lock", async () => {
    const tag = await db.blogTag.create({ data: category() });
    const request = { kind: "blogTag", id: tag.id } as const;
    const { token } = await service.preview(request, actor);
    const command = { ...request, mode: "delete", token } as const;
    await expect(service.confirm(command, { ...actor, id: allocate() })).rejects.toMatchObject({
      response: { code: "DELETION_PREVIEW_STALE" }
    });
    await db.$transaction(async (tx) => {
      await tx.blogTag.update({ ...where(tag.id), data: { nameEn: "QA edit" } });
      await expect(service.confirm(command, actor)).rejects.toMatchObject({
        status: 409,
        response: { code: "DELETION_BUSY" }
      });
    });
    await submit(request, "delete");
    expect(await db.blogTag.findUnique(where(tag.id))).toBeNull();
  });
  it("rejects new or stale references, recognizes old slugs, and removes owned aliases only", async () => {
    const owner = await page();
    const request = { kind: "page", id: owner.id } as const;
    const alias = await db.publicRedirect.create({
      data: {
        id: allocate(),
        sourcePath: "/previous-" + allocate(),
        targetPath: "/ar/" + owner.slugAr,
        aliasPageId: owner.id
      }
    });
    const plan = await service.preview(request, actor);
    expect(plan.blockers).toEqual([]);
    const link = await db.navigationItem.create({
      data: {
        id: allocate(),
        url: alias.sourcePath + "?test=1#top",
        labelAr: "وصلة",
        labelEn: "Link"
      }
    });
    await expect(
      service.confirm({ ...request, mode: "delete", token: plan.token }, actor)
    ).rejects.toMatchObject({ status: 409, response: { code: "DELETION_PREVIEW_STALE" } });
    const child = await page();
    await db.page.update({ ...where(child.id), data: { parentId: owner.id } });
    const manual = await db.publicRedirect.create({
      data: { id: allocate(), sourcePath: "/manual-" + allocate(), targetPath: alias.sourcePath }
    });
    expect((await service.preview(request, actor)).blockers.map((b) => b.kind).sort()).toEqual([
      "navigation",
      "page",
      "redirect"
    ]);
    await expect(submit(request, "delete")).rejects.toMatchObject({
      response: { code: "DELETION_IN_USE" }
    });
    await db.navigationItem.delete(where(link.id));
    await db.publicRedirect.delete(where(manual.id));
    await submit({ kind: "page", id: child.id }, "delete");
    await submit(request, "delete");
    expect(await db.publicRedirect.findUnique(where(alias.id))).toBeNull();
  });
  it("moves features, removes an optional category, and protects card links in templates and block defaults", async () => {
    const categoryA = await db.featureCategory.create({ data: category() });
    const categoryB = await db.featureCategory.create({ data: category() });
    const owner = await page("FEATURE_DETAIL");
    const feature = await db.feature.create({
      data: {
        id: allocate(),
        pageId: owner.id,
        categoryId: categoryA.id,
        summaryEn: "QA",
        summaryAr: "اختبار",
        iconKey: "test"
      }
    });
    const request = { kind: "featureCategory", id: categoryA.id } as const;
    const renderer = await db.widgetDefinition.create({
      data: { id: allocate(), key: allocate(), ...name, category: "qa", schema: {} }
    });
    const block = await db.blockDefinition.create({
      data: {
        id: allocate(),
        key: allocate(),
        ...name,
        category: "qa",
        styleKey: "default",
        widgetDefinitionId: renderer.id,
        defaultContentAr: { cards_grid: [{ featurePageId: owner.id }] },
        defaultContentEn: {}
      }
    });
    const section = await db.templateSection.create({
      data: {
        id: allocate(),
        templateId: sourceTemplateId,
        blockDefinitionId: block.id,
        contentAr: {},
        contentEn: { featureHighlights: [{ featureCategoryId: categoryA.id }] }
      }
    });
    const plan = await service.preview(request, actor);
    expect(plan.cascadeBlockers.map((b) => b.id)).toEqual([block.id]);
    expect(plan.blockers.map((b) => b.id)).toEqual([sourceTemplateId]);
    await expect(submit(request, "unassign")).rejects.toMatchObject({ status: 409 });
    await db.templateSection.delete(where(section.id));
    await expect(submit(request, "cascade")).rejects.toMatchObject({ status: 409 });
    await expect(submit(request, "move", allocate())).rejects.toMatchObject({
      response: { code: "DELETION_TARGET_MISSING" }
    });
    await submit(request, "move", categoryB.id);
    expect((await db.feature.findUniqueOrThrow(where(feature.id))).categoryId).toBe(categoryB.id);
    await submit({ ...request, id: categoryB.id }, "unassign");
    expect((await db.feature.findUniqueOrThrow(where(feature.id))).categoryId).toBeNull();
    expect((await db.page.findUniqueOrThrow(where(owner.id))).version).toBe(owner.version + 2);
    await db.blockDefinition.update({ ...where(block.id), data: { defaultContentAr: {} } });
    await submit({ kind: "page", id: owner.id }, "delete");
    expect(await db.feature.findUnique(where(feature.id))).toBeNull();
  });
  it("deduplicates transferred tags, handles detached posts and cascades through scheduled pages", async () => {
    const [a, b, c] = await Promise.all(
      [1, 2, 3].map(() => db.blogTag.create({ data: category() }))
    );
    const owner = await page("BLOG_POST");
    const assigned = await db.blogCategory.create({ data: category() });
    const attached = await db.blogPost.create({
      data: {
        id: allocate(),
        ...title,
        ...slugs(),
        pageId: owner.id,
        scheduledAt: new Date("2050-01-01"),
        categoryId: assigned.id
      }
    });
    const detached = await db.blogPost.create({ data: { id: allocate(), ...title, ...slugs() } });
    await db.blogPostTag.createMany({
      data: [
        { blogPostId: attached.id, tagId: a!.id },
        { blogPostId: attached.id, tagId: b!.id },
        { blogPostId: attached.id, tagId: c!.id },
        { blogPostId: detached.id, tagId: a!.id }
      ]
    });
    const request = { kind: "blogTag", id: a!.id } as const;
    expect(
      (
        await service.preview(request, {
          ...actor,
          permissions: ["blog.write", "pages.write", "blog.taxonomy.delete"]
        })
      ).canCascade
    ).toBe(false);
    await submit(request, "move", b!.id);
    expect(await db.blogPostTag.count({ where: { tagId: b!.id } })).toBe(2);
    expect(await db.blogPostTag.count({ where: { tagId: c!.id } })).toBe(1);
    await submit({ ...request, id: c!.id }, "unassign");
    await submit({ kind: "blogCategory", id: assigned.id }, "unassign");
    expect((await db.blogPost.findUniqueOrThrow(where(attached.id))).categoryId).toBeNull();
    const result = await submit({ ...request, id: b!.id }, "cascade");
    expect(result.count).toBe(2);
    expect(await db.page.findUnique(where(owner.id))).toBeNull();
    expect(await db.blogPost.count({ where: { id: { in: [attached.id, detached.id] } } })).toBe(0);
    expect(
      await db.auditLog.count({ where: { actorId: actor.id, action: "blog_post.delete" } })
    ).toBe(2);
  });
  it("rolls back cascade on audit failure without invalidating the cache, and rejects stale versions", async () => {
    const owner = await page("FEATURE_DETAIL");
    const group = await db.featureCategory.create({ data: category() });
    const feature = await db.feature.create({
      data: {
        id: allocate(),
        pageId: owner.id,
        categoryId: group.id,
        summaryEn: "QA",
        summaryAr: "اختبار",
        iconKey: "test"
      }
    });
    const request = { kind: "featureCategory", id: group.id } as const;
    const plan = await service.preview(request, actor);
    await db.page.update({ ...where(owner.id), data: { version: { increment: 1 } } });
    await expect(
      service.confirm({ ...request, mode: "cascade", token: plan.token }, actor)
    ).rejects.toMatchObject({ response: { code: "DELETION_PREVIEW_STALE" } });
    const invalidate = vi.spyOn(cache, "invalidate");
    vi.spyOn(audit, "write").mockRejectedValueOnce(new Error("test rollback"));
    await expect(submit(request, "cascade")).rejects.toThrow("test rollback");
    expect(invalidate).not.toHaveBeenCalled();
    expect(await db.feature.findUnique(where(feature.id))).not.toBeNull();
    expect(await db.page.findUnique(where(owner.id))).not.toBeNull();
    await submit(request, "cascade");
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(await db.feature.findUnique(where(feature.id))).toBeNull();
  });
  it("rejects links to taxonomy filters on the legacy endpoint and only deletes an unused tag", async () => {
    const index = await page("BLOG_INDEX");
    const tag = await db.blogTag.create({ data: category() });
    const link = await db.navigationItem.create({
      data: {
        id: allocate(),
        labelAr: "الوسم",
        labelEn: "Tag",
        url: "/en/" + index.slugEn + "?tag=" + tag.slugEn
      }
    });
    const remove = () => deleteUnusedEditorialTaxonomy(db, audit, "blogTag", tag.id, actor.id);
    await expect(remove()).rejects.toMatchObject({ status: 409 });
    await db.navigationItem.delete(where(link.id));
    await expect(remove()).resolves.toEqual({ id: tag.id });
  });
});
