import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

import { AuditService } from "../audit/audit.service.js";
import { PagePublicationService } from "../cms/pages/page-publication.service.js";
import { compositionConflict } from "../cms/shared/optimistic-update.js";
import { PrismaService } from "../database/prisma.service.js";
import { blogPublicationDate } from "./blog-publication-date.js";
import type { BlogPublicationScheduleDto } from "./dto/blog-publication-schedule.dto.js";

const scheduleAction = "blog_post.schedule";
const postSelection = {
  id: true,
  status: true,
  scheduledAt: true,
  publishedAt: true,
  page: {
    select: {
      id: true,
      purpose: true,
      status: true,
      publishedAt: true,
      scheduledAt: true,
      version: true
    }
  }
} satisfies Prisma.BlogPostSelect;

type BlogSchedule = Prisma.BlogPostGetPayload<{ select: typeof postSelection }>;
type ScheduledPage = NonNullable<BlogSchedule["page"]>;

export interface DueBlogPublication {
  id: string;
  scheduledAt: Date;
}

@Injectable()
export class BlogPublicationScheduleService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PagePublicationService) private readonly publication: PagePublicationService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async setSchedule(id: string, dto: BlogPublicationScheduleDto, actorId?: string) {
    const date = dto.scheduledAt === null ? null : new Date(dto.scheduledAt);
    let pageId: string | undefined;
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const post = await tx.blogPost.findUnique({ where: { id }, select: postSelection });
          if (!post) throw new NotFoundException("Blog post not found.");
          const page = post.page;
          if (!page || page.purpose !== "BLOG_POST") {
            throw new BadRequestException({
              code: "BLOG_PAGE_REQUIRED",
              message: "Link this article to a Blog Post page before scheduling publication."
            });
          }
          pageId = page.id;
          if (page.version !== dto.expectedPageVersion) {
            throw compositionConflict(page.id, dto.expectedPageVersion);
          }
          if (date) {
            if (page.status !== "DRAFT" || post.status !== "DRAFT") {
              throw new BadRequestException({
                code: "BLOG_SCHEDULE_DRAFT_REQUIRED",
                message: "Only a draft article and draft page can be scheduled for publication."
              });
            }
            await this.publication.validateMany([page.id], tx);
            if (!(date.getTime() > (await databaseNow(tx)).getTime())) {
              throw new BadRequestException({
                code: "BLOG_SCHEDULE_FUTURE_REQUIRED",
                message: "Choose a future publication date and time."
              });
            }
          }

          await updatePair(tx, post, page, { scheduledAt: date, updatedById: actorId });
          const scheduledAt = date?.toISOString() ?? null;
          await this.audit.write(
            {
              actorId,
              action: date ? scheduleAction : "blog_post.schedule_cancel",
              entityType: "BlogPost",
              entityId: id,
              metadata: { pageId: page.id, scheduledAt, expectedVersion: dto.expectedPageVersion }
            },
            tx
          );
          return {
            id,
            pageId: page.id,
            status: post.status,
            scheduledAt,
            pageVersion: dto.expectedPageVersion + 1
          };
        },
        { isolationLevel: "Serializable" }
      );
    } catch (error) {
      if (pageId && isWriteConflict(error)) {
        throw compositionConflict(pageId, dto.expectedPageVersion);
      }
      throw error;
    }
  }

  findDueBatch(after: DueBlogPublication | null, take: number) {
    // The audit entry proves this was saved through the guarded scheduling action.
    // A matching pair of historical timestamps alone cannot start publication.
    const afterDate = after?.scheduledAt.toISOString() ?? null;
    return this.prisma.$queryRaw<DueBlogPublication[]>`
      SELECT post."id", post."scheduledAt"
      FROM "BlogPost" AS post
      JOIN "Page" AS page ON page."id" = post."pageId"
      WHERE post."status" = 'DRAFT'
        AND page."status" = 'DRAFT' AND page."purpose" = 'BLOG_POST'
        AND page."scheduledAt" = post."scheduledAt"
        AND post."scheduledAt" <= CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
        AND (${afterDate}::timestamp IS NULL
          OR (post."scheduledAt", post."id") > (${afterDate}::timestamp, ${after?.id ?? ""}))
        AND EXISTS (
          SELECT 1 FROM "AuditLog" AS audit
          WHERE audit."entityType" = 'BlogPost'
            AND audit."entityId" = post."id"
            AND audit."action" = ${scheduleAction}
            AND audit."metadata"->>'pageId' = page."id"
            AND audit."metadata"->>'scheduledAt'
              = to_char(post."scheduledAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        )
      ORDER BY post."scheduledAt", post."id"
      LIMIT ${take}
    `;
  }

  async publishDue(candidate: DueBlogPublication): Promise<string | null> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const post = await tx.blogPost.findUnique({
            where: { id: candidate.id },
            select: postSelection
          });
          const page = post?.page;
          const time = candidate.scheduledAt.getTime();
          if (
            !post ||
            post.status !== "DRAFT" ||
            post.scheduledAt?.getTime() !== time ||
            !page ||
            page.purpose !== "BLOG_POST" ||
            page.status !== "DRAFT" ||
            page.scheduledAt?.getTime() !== time
          )
            return null;
          if (
            !(await tx.auditLog.findFirst({
              where: {
                action: scheduleAction,
                entityType: "BlogPost",
                entityId: post.id,
                AND: [
                  { metadata: { path: ["pageId"], equals: page.id } },
                  {
                    metadata: { path: ["scheduledAt"], equals: candidate.scheduledAt.toISOString() }
                  }
                ]
              },
              select: { id: true }
            }))
          )
            return null;

          const now = await databaseNow(tx);
          if (time > now.getTime()) return null;
          await this.publication.validateMany([page.id], tx);
          const publishedAt = blogPublicationDate({ ...page, blogPost: post }) ?? now;
          await updatePair(tx, post, page, { scheduledAt: null, status: "PUBLISHED", publishedAt });
          await this.audit.write(
            {
              action: "blog_post.publish_scheduled",
              entityType: "BlogPost",
              entityId: post.id,
              metadata: { pageId: page.id, scheduledAt: candidate.scheduledAt.toISOString() }
            },
            tx
          );
          return page.id;
        },
        { isolationLevel: "Serializable" }
      );
    } catch (error) {
      if (isWriteConflict(error)) return null;
      throw error;
    }
  }
}

async function databaseNow(tx: Prisma.TransactionClient): Promise<Date> {
  const [result] = await tx.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() AS "now"`;
  return result.now;
}

async function updatePair(
  tx: Prisma.TransactionClient,
  post: BlogSchedule,
  page: ScheduledPage,
  data: {
    scheduledAt: Date | null;
    status?: "PUBLISHED";
    publishedAt?: Date;
    updatedById?: string;
  }
) {
  const pageWrite = await tx.page.updateMany({
    where: {
      id: page.id,
      version: page.version,
      status: page.status,
      scheduledAt: page.scheduledAt
    },
    data: { ...data, version: { increment: 1 } }
  });
  if (pageWrite.count !== 1) throw compositionConflict(page.id, page.version);

  const blogWrite = await tx.blogPost.updateMany({
    where: { id: post.id, pageId: page.id, status: post.status, scheduledAt: post.scheduledAt },
    data
  });
  if (blogWrite.count !== 1) throw compositionConflict(page.id, page.version);
}

function isWriteConflict(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2034");
}
