import { ConflictException, ForbiddenException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { blogPublicationDate } from "../../content/blog-publication-date.js";
import type { BulkPageStatusDto } from "./dto/pages.dto.js";
import type { PagePublicationService } from "./page-publication.service.js";

export async function updatePageStatus(
  tx: Prisma.TransactionClient,
  publication: PagePublicationService,
  { ids, status }: BulkPageStatusDto,
  actorId?: string,
  permissions?: string[]
) {
  const pages = await tx.page.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      purpose: true,
      version: true,
      publishedAt: true,
      blogPost: { select: { publishedAt: true } }
    }
  });
  for (const { purpose } of pages) {
    if (
      permissions &&
      ((purpose === "FEATURE_DETAIL" && !permissions.includes("features.publish")) ||
        (purpose === "BLOG_POST" && !permissions.includes("blog.publish")))
    )
      throw new ForbiddenException();
  }
  if (status === "PUBLISHED") await publication.validateMany(ids, tx);

  // Already synchronized articles need only a status change. Group them together
  // even when each has its own date. Only legacy mismatches need a date repair.
  const now = new Date();
  const groups = new Map<number | undefined, typeof pages>();
  for (const page of pages) {
    let instant: number | undefined;
    if (status === "PUBLISHED") {
      const existing = page.purpose === "BLOG_POST" ? blogPublicationDate(page) : null;
      if (!existing) instant = now.getTime();
      else if (page.publishedAt?.getTime() !== page.blogPost?.publishedAt?.getTime()) {
        instant = existing.getTime();
      }
    }
    const group = groups.get(instant) ?? [];
    group.push(page);
    groups.set(instant, group);
  }
  for (const [instant, group] of groups) {
    const data = {
      status,
      scheduledAt: null,
      updatedById: actorId,
      publishedAt: instant === undefined ? undefined : new Date(instant)
    };
    const updated = await tx.page.updateMany({
      where: { OR: group.map(({ id, version }) => ({ id, version })) },
      data: { ...data, version: { increment: 1 } }
    });
    if (updated.count !== group.length) {
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "Reload the pages before publishing."
      });
    }
    const pageIds = group.filter(({ purpose }) => purpose === "BLOG_POST").map(({ id }) => id);
    if (pageIds.length) {
      await tx.blogPost.updateMany({ where: { pageId: { in: pageIds } }, data });
    }
  }
  return pages.length;
}
