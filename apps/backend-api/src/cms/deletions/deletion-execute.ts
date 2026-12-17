import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import type { AuditService } from "../../audit/audit.service.js";
import type { ConfirmDeletionDto } from "./deletion.dto.js";
import type { Actor, Subject, Tx } from "./deletion-subject.js";

export function stale() {
  return new ConflictException({
    code: "DELETION_PREVIEW_STALE",
    message: "The content or its references changed. Review the deletion again."
  });
}
function invalid() {
  return new BadRequestException({
    code: "DELETION_MODE_INVALID",
    message: "Choose an available deletion mode and a valid replacement."
  });
}
export function inUse() {
  return new ConflictException({
    code: "DELETION_IN_USE",
    message: "Other destinations still reference this content."
  });
}

export function checkMode(
  dto: ConfirmDeletionDto,
  subject: Subject,
  blocked: boolean,
  cascadeBlocked: boolean
) {
  const available = subject.assigned.length ? ["move", "unassign", "cascade"] : ["delete"];
  if (!available.includes(dto.mode)) throw invalid();
  if (!subject.canDelete || (dto.mode === "cascade" && !subject.canCascade))
    throw new ForbiddenException();
  if (blocked || (dto.mode === "cascade" && cascadeBlocked)) throw inUse();
  if (dto.mode === "move") {
    if (!dto.targetId || dto.targetId === dto.id) throw invalid();
  } else if (dto.targetId !== undefined) throw invalid();
}

const taxonomyActions = {
  featureCategory: { action: "feature_category.delete", entityType: "FeatureCategory" },
  blogCategory: { action: "blog_category.delete", entityType: "BlogCategory" },
  blogTag: { action: "blog_tag.delete", entityType: "BlogTag" }
};

async function reassign(tx: Tx, dto: ConfirmDeletionDto, subject: Subject, actorId: string) {
  const { id, kind, targetId } = dto;
  if (kind === "page") throw invalid();
  if (targetId) {
    const where = { where: { id: targetId }, select: { id: true } };
    const found =
      kind === "featureCategory"
        ? await tx.featureCategory.findUnique(where)
        : kind === "blogCategory"
          ? await tx.blogCategory.findUnique(where)
          : await tx.blogTag.findUnique(where);
    if (!found)
      throw new ConflictException({
        code: "DELETION_TARGET_MISSING",
        message: "The selected destination no longer exists."
      });
  }
  const data = { categoryId: targetId ?? null };
  if (kind === "featureCategory") {
    const result = await tx.feature.updateMany({ where: { categoryId: id }, data });
    if (result.count !== subject.features.length) throw stale();
  } else if (kind === "blogCategory") {
    const result = await tx.blogPost.updateMany({
      where: { categoryId: id },
      data: { ...data, updatedById: actorId }
    });
    if (result.count !== subject.posts.length) throw stale();
  } else {
    if (targetId)
      await tx.blogPostTag.createMany({
        data: subject.posts.map((post) => ({ tagId: targetId, blogPostId: post.id })),
        skipDuplicates: true
      });
    const removed = await tx.blogPostTag.deleteMany({ where: { tagId: id } });
    if (removed.count !== subject.posts.length) throw stale();
    await tx.blogPost.updateMany({
      where: { id: { in: subject.posts.map((post) => post.id) } },
      data: { updatedById: actorId }
    });
  }
  if (subject.pages.length) {
    const changed = await tx.page.updateMany({
      where: { id: { in: [...subject.pageIds] } },
      data: { updatedById: actorId, version: { increment: 1 } }
    });
    if (changed.count !== subject.pages.length) throw stale();
  }
}

// Delete the post explicitly because Page -> BlogPost has ON DELETE SET NULL.
// Page widgets, feature metadata, generated aliases and tag joins use owned cascades.
async function removeMembers(tx: Tx, audit: AuditService, subject: Subject, actorId: string) {
  if (subject.posts.length) {
    const removed = await tx.blogPost.deleteMany({
      where: { id: { in: subject.posts.map((post) => post.id) } }
    });
    if (removed.count !== subject.posts.length) throw stale();
    for (const post of subject.posts)
      await audit.write(
        { actorId, action: "blog_post.delete", entityType: "BlogPost", entityId: post.id },
        tx
      );
  }
  if (subject.pages.length) {
    const removed = await tx.page.deleteMany({ where: { id: { in: [...subject.pageIds] } } });
    if (removed.count !== subject.pages.length) throw stale();
    for (const page of subject.pages)
      await audit.write(
        {
          actorId,
          action: "page.delete",
          entityType: "Page",
          entityId: page.id,
          metadata: { expectedVersion: page.version, purpose: page.purpose, status: page.status }
        },
        tx
      );
  }
}

export async function executeDeletion(
  tx: Tx,
  audit: AuditService,
  subject: Subject,
  dto: ConfirmDeletionDto,
  actorId: Actor["id"]
) {
  const { id, kind, mode } = dto;
  if (kind === "page" || mode === "cascade") await removeMembers(tx, audit, subject, actorId);
  else if (mode !== "delete") await reassign(tx, dto, subject, actorId);
  const count = kind === "page" ? 1 : subject.assigned.length;
  if (kind !== "page") {
    const removed =
      kind === "featureCategory"
        ? await tx.featureCategory.deleteMany({ where: { id, features: { none: {} } } })
        : kind === "blogCategory"
          ? await tx.blogCategory.deleteMany({ where: { id, posts: { none: {} } } })
          : await tx.blogTag.deleteMany({ where: { id, posts: { none: {} } } });
    if (removed.count !== 1) throw stale();
    await audit.write(
      {
        actorId,
        ...taxonomyActions[kind],
        entityId: id,
        metadata: { mode, count, ...(dto.targetId ? { targetId: dto.targetId } : {}) }
      },
      tx
    );
  }
  return { id, count };
}
