import "reflect-metadata";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { AuditService } from "../audit/audit.service.js";
import type { PagePublicationService } from "../cms/pages/page-publication.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { BlogPublicationScheduleService } from "./blog-publication-schedule.service.js";

const scheduledAt = new Date("2026-12-12T09:00:00.000Z");

interface HarnessOptions {
  due?: boolean;
  pageStatus?: string;
  blogStatus?: string;
  pageDate?: Date | null;
  blogDate?: Date | null;
  intent?: boolean;
}

function harness({
  due = false,
  pageStatus = "DRAFT",
  blogStatus = "DRAFT",
  pageDate = due ? scheduledAt : null,
  blogDate = due ? scheduledAt : null,
  intent = due
}: HarnessOptions = {}) {
  const page = {
    id: "page-id",
    purpose: "BLOG_POST",
    version: 7,
    status: pageStatus,
    scheduledAt: pageDate
  };
  const blog = { id: "blog-id", status: blogStatus, scheduledAt: blogDate, page };
  const logs: unknown[] = [];
  const tx = {
    $queryRaw: vi
      .fn()
      .mockResolvedValue([
        { now: new Date(due ? "2026-12-12T09:00:00.000Z" : "2026-12-12T08:00:00.000Z") }
      ]),
    page: {
      updateMany: vi.fn(async ({ data }) => {
        Object.assign(page, { ...data, version: page.version + 1 });
        return { count: 1 };
      })
    },
    blogPost: {
      findUnique: vi.fn(async () => blog),
      updateMany: vi.fn(async ({ data }) => {
        Object.assign(blog, data);
        return { count: 1 };
      })
    },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(intent ? { id: "schedule-audit-id" } : null),
      create: vi.fn(async ({ data }) => logs.push(data))
    }
  };
  const prisma = {
    $transaction: vi.fn(async (operation) => operation(tx))
  } as unknown as PrismaService;
  const publication = { validateMany: vi.fn().mockResolvedValue(undefined) };
  const service = new BlogPublicationScheduleService(
    prisma,
    publication as unknown as PagePublicationService,
    new AuditService(prisma)
  );
  return { page, blog, tx, publication, service, logs };
}

describe("Blog publication schedule", () => {
  it("stores an offset-bearing instant as UTC on both drafts and audits the staff action", async () => {
    const { service, page, blog, tx, publication, logs } = harness();
    const result = await service.setSchedule(
      "blog-id",
      {
        scheduledAt: "2026-12-12T11:00:00+02:00",
        expectedPageVersion: 7
      },
      "staff-id"
    );

    expect(result).toEqual({
      id: "blog-id",
      pageId: "page-id",
      status: "DRAFT",
      scheduledAt: "2026-12-12T09:00:00.000Z",
      pageVersion: 8
    });
    expect(page).toMatchObject({ status: "DRAFT", scheduledAt, version: 8 });
    expect(blog).toMatchObject({ status: "DRAFT", scheduledAt });
    expect(publication.validateMany).toHaveBeenCalledWith(["page-id"], tx);
    expect(logs).toMatchObject([
      { action: "blog_post.schedule", actorId: "staff-id", entityId: "blog-id" }
    ]);
  });

  it("clears both schedule fields without requiring publishable content", async () => {
    const { service, page, blog, publication } = harness({ due: true });
    await service.setSchedule("blog-id", { scheduledAt: null, expectedPageVersion: 7 }, "staff-id");

    expect(page).toMatchObject({ status: "DRAFT", scheduledAt: null, version: 8 });
    expect(blog).toMatchObject({ status: "DRAFT", scheduledAt: null });
    expect(publication.validateMany).not.toHaveBeenCalled();
  });

  it("preserves a live article when a future publish is requested", async () => {
    const { service, page, blog, logs } = harness({
      pageStatus: "PUBLISHED",
      blogStatus: "PUBLISHED"
    });
    await expect(
      service.setSchedule(
        "blog-id",
        {
          scheduledAt: scheduledAt.toISOString(),
          expectedPageVersion: 7
        },
        "staff-id"
      )
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(page).toMatchObject({ status: "PUBLISHED", scheduledAt: null });
    expect(blog).toMatchObject({ status: "PUBLISHED", scheduledAt: null });
    expect(logs).toEqual([]);
  });

  it("uses the Page version to reject a stale schedule write", async () => {
    const { service, page, blog } = harness();
    await expect(
      service.setSchedule(
        "blog-id",
        {
          scheduledAt: scheduledAt.toISOString(),
          expectedPageVersion: 6
        },
        "staff-id"
      )
    ).rejects.toBeInstanceOf(ConflictException);

    expect(page.scheduledAt).toBeNull();
    expect(blog.scheduledAt).toBeNull();
  });

  it("rejects a requested instant equal to the database clock", async () => {
    const { service, tx } = harness({ due: true });
    await expect(
      service.setSchedule(
        "blog-id",
        {
          scheduledAt: scheduledAt.toISOString(),
          expectedPageVersion: 7
        },
        "staff-id"
      )
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tx.page.updateMany).not.toHaveBeenCalled();
  });

  it("publishes both records exactly when due and only once on subsequent polls", async () => {
    const { service, page, blog, logs, publication, tx } = harness({ due: true });
    const candidate = { id: "blog-id", scheduledAt };
    await expect(service.publishDue(candidate)).resolves.toBe("page-id");
    await expect(service.publishDue(candidate)).resolves.toBeNull();

    expect(page).toMatchObject({
      status: "PUBLISHED",
      scheduledAt: null,
      publishedAt: scheduledAt,
      version: 8
    });
    expect(blog).toMatchObject({
      status: "PUBLISHED",
      scheduledAt: null,
      publishedAt: scheduledAt
    });
    expect(publication.validateMany).toHaveBeenCalledWith(["page-id"], tx);
    expect(logs).toMatchObject([{ action: "blog_post.publish_scheduled", entityId: "blog-id" }]);
  });

  it("keeps the article date separate from the schedule clock", async () => {
    const { service, page, blog } = harness({ due: true });
    const publishedAt = new Date("2022-01-01T12:34:00Z");
    Object.assign(blog, { publishedAt });
    await expect(service.publishDue({ id: "blog-id", scheduledAt })).resolves.toBe("page-id");
    expect(page).toMatchObject({ publishedAt, status: "PUBLISHED", scheduledAt: null });
    expect(blog).toMatchObject({ publishedAt, status: "PUBLISHED", scheduledAt: null });
  });

  it.each([
    { due: false, pageDate: scheduledAt, blogDate: scheduledAt, intent: true },
    { due: true, intent: false },
    { due: true, pageDate: null },
    { due: true, blogStatus: "ARCHIVED" }
  ])("preserves a pair that is early, legacy, canceled or archived (%o)", async (options) => {
    const { service, page, blog, tx } = harness(options);
    await expect(service.publishDue({ id: "blog-id", scheduledAt })).resolves.toBeNull();

    expect(page.version).toBe(7);
    expect(blog.status).toBe(options.blogStatus ?? "DRAFT");
    expect(tx.page.updateMany).not.toHaveBeenCalled();
  });

  it("preserves the pending schedule when current readiness fails", async () => {
    const { service, page, blog, publication, logs } = harness({ due: true });
    publication.validateMany.mockRejectedValueOnce(new BadRequestException("Invalid media"));
    await expect(service.publishDue({ id: "blog-id", scheduledAt })).rejects.toBeInstanceOf(
      BadRequestException
    );

    expect(page).toMatchObject({ status: "DRAFT", scheduledAt, version: 7 });
    expect(blog).toMatchObject({ status: "DRAFT", scheduledAt });
    expect(logs).toEqual([]);
  });
});
