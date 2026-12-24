import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import {
  odooSimulationEnabled,
  odooQueueName,
  odooLiveEnabled,
  odooQueuePrefix
} from "@taskedin/shared-types-validation";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedStaff } from "../common/decorators/current-staff.decorator.js";
import { currentPolicy } from "../odoo/odoo-policy.js";
import { retryAllowed } from "../odoo/odoo-log-query.js";

export async function siteProbe(site: "public" | "admin", deployed: boolean) {
  // Fixed internal targets match the container health probes. Never visit CMS-controlled URLs.
  const host = deployed ? site : "127.0.0.1";
  const endpoint = site === "public" ? "3000/brand/taskedin-favicon.png" : "3001/login";
  try {
    const response = await fetch(`http://${host}:${endpoint}`, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(3200)
    });
    return response.ok ? "ready" : "unavailable";
  } catch {
    return "unavailable";
  }
}

export async function workers() {
  const enabled = odooSimulationEnabled(process.env) || odooLiveEnabled(process.env);
  const url = process.env.REDIS_URL;
  if (!url) return enabled ? "unknown" : "disabled";
  const redis = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 1400,
    commandTimeout: 1800,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null
  });
  let queue: Queue | undefined;
  redis.on("error", () => undefined);
  try {
    await redis.connect();
    queue = new Queue(odooQueueName(process.env), {
      connection: redis,
      prefix: odooQueuePrefix(process.env),
      skipMetasUpdate: true
    });
    queue.on("error", () => undefined);
    const connected = (await queue.getWorkersCount()) > 0;
    return enabled ? (connected ? "ready" : "offline") : connected ? "standby" : "disabled";
  } catch {
    return "unknown";
  } finally {
    redis.disconnect();
    void queue?.close().catch(() => undefined);
  }
}

export async function operationalLogs(db: PrismaService, input: unknown) {
  const query = z
    .strictObject({
      page: z.coerce.number().int().min(1).max(100000).default(1),
      size: z.coerce.number().int().min(1).max(100).default(20),
      severity: z.enum(["INFO", "WARNING", "ERROR"]).optional(),
      service: z
        .string()
        .regex(/^[a-z0-9_-]{1,50}$/i)
        .optional(),
      search: z.string().trim().max(100).optional(),
      from: z.iso.datetime().optional(),
      to: z.iso.datetime().optional(),
      sort: z
        .enum(["createdAt", "status", "elapsedMs", "service", "severity", "operation"])
        .default("createdAt"),
      order: z.enum(["asc", "desc"]).default("desc")
    })
    .safeParse(input);
  if (!query.success) throw new BadRequestException("Invalid log filters.");
  const { page, size, severity, service, search, from, to, sort, order } = query.data;
  const where = {
    severity,
    service,
    createdAt: { gte: from, lt: to },
    ...(search
      ? {
          OR: [
            { operation: { contains: search, mode: "insensitive" as const } },
            { id: { startsWith: search } },
            ...(/^\d{3}$/.test(search) ? [{ status: Number(search) }] : [])
          ]
        }
      : {})
  };
  const [items, total, levels, services] = await db.$transaction([
    db.systemOperation.findMany({
      where,
      orderBy: [{ [sort]: order }, { id: "desc" }],
      take: size,
      skip: (page - 1) * size
    }),
    db.systemOperation.count({ where }),
    db.systemOperation.groupBy({
      by: ["severity"],
      _count: true,
      where: { createdAt: { gte: new Date(Date.now() - 86400000) } }
    }),
    db.systemOperation.groupBy({
      by: ["service"],
      take: 100,
      orderBy: { service: "asc" }
    })
  ]);
  return {
    items,
    total,
    services: services.map(({ service }) => service),
    counts: Object.fromEntries(levels.map((g) => [g.severity, g._count]))
  };
}

export async function jobs(db: PrismaService, actor: AuthenticatedStaff) {
  const allowed = (key: string) => actor.permissions.includes(key);
  const [deliveries, policy, scheduled, published, emails, worker] = await Promise.all([
    allowed("odoo.read")
      ? db.odooSyncLog.findMany({
          select: {
            id: true,
            attemptCount: true,
            status: true,
            retryAt: true,
            updatedAt: true,
            version: true,
            needsReview: true,
            externalRecordId: true,
            leaseUntil: true,
            simulation: true,
            liveBinding: true,
            routeKey: true,
            targetObject: true
          },
          orderBy: { updatedAt: "desc" },
          take: 200
        })
      : [],
    allowed("odoo.read") ? currentPolicy(db) : null,
    allowed("blog.read")
      ? db.blogPost.findMany({
          where: { scheduledAt: { not: null }, pageId: { not: null } },
          select: { id: true, scheduledAt: true, updatedAt: true },
          orderBy: { scheduledAt: "asc" },
          take: 200
        })
      : [],
    allowed("blog.read")
      ? db.auditLog.findMany({
          where: { action: "blog_post.publish_scheduled" },
          select: { id: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 100
        })
      : [],
    db.systemEmailLog.findMany({
      select: { id: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 100
    }),
    workers()
  ]);
  const history = (id: string, service: string, status: string, updatedAt: Date) => ({
    id,
    service,
    status,
    updatedAt,
    attempts: 1,
    due: null,
    canRetry: false,
    version: 0
  });
  const items = [
    ...deliveries.map((row) => ({
      id: row.id,
      service: "odoo",
      status: row.leaseUntil && row.leaseUntil > new Date() ? "RUNNING" : row.status,
      updatedAt: row.updatedAt,
      attempts: row.attemptCount,
      due: row.retryAt,
      version: row.version,
      canRetry: Boolean(
        policy && allowed("odoo.retry") && allowed("system.jobs.retry") && retryAllowed(row, policy)
      )
    })),
    ...scheduled.map((row) => ({
      ...history(row.id, "publication", "PENDING", row.updatedAt),
      due: row.scheduledAt,
      attempts: 0
    })),
    ...published.map((row) => history(row.id, "publication", "SUCCESS", row.createdAt)),
    ...emails.map((row) => history(row.id, "email", row.status, row.createdAt))
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  return { worker, items };
}
