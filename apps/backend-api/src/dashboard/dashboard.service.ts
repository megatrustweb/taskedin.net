import { Inject, Injectable } from "@nestjs/common";
import { MAX_PUBLISHED_PRICING_PLANS } from "@taskedin/shared-types-validation";
import { dashboardVersions } from "../config/application-versions.js";
import { PrismaService } from "../database/prisma.service.js";

const rangeOptions = [7, 30, 90] as const;
type DashboardRange = (typeof rangeOptions)[number];

type StatusGroup = {
  status: string;
  _count: { _all: number };
};

type CategoryGroup = {
  category: string;
  _count: { _all: number };
};

const applicationVersions = dashboardVersions(process.env);

export interface DashboardStatusCounts {
  total: number;
  draft: number;
  published: number;
  archived: number;
}

function hasPermission(permissions: readonly string[], key: string) {
  return permissions.includes(key);
}

function countGroups(rows: StatusGroup[] | null): DashboardStatusCounts | null {
  if (!rows) return null;

  const values = Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
  const draft = values.DRAFT ?? 0;
  const published = values.PUBLISHED ?? 0;
  const archived = values.ARCHIVED ?? 0;
  return { archived, draft, published, total: draft + published + archived };
}

function workflowCounts(rows: StatusGroup[] | null) {
  if (!rows) return null;

  const values = Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
  const newCount = values.NEW ?? 0;
  const inProgress = values.IN_PROGRESS ?? 0;
  const resolved = values.RESOLVED ?? 0;
  return {
    inProgress,
    new: newCount,
    open: newCount + inProgress,
    resolved,
    total: newCount + inProgress + resolved
  };
}

function syncCounts(rows: StatusGroup[] | null) {
  if (!rows) return null;

  const values = Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
  const failed = values.FAILED ?? 0;
  const pending = values.PENDING ?? 0;
  const retrying = values.RETRYING ?? 0;
  const success = values.SUCCESS ?? 0;
  const completed = success + failed;
  return {
    failed,
    pending,
    retrying,
    success,
    successRate: completed > 0 ? Math.round((success / completed) * 100) : null,
    total: failed + pending + retrying + success
  };
}

function mediaCounts(rows: CategoryGroup[] | null) {
  if (!rows) return null;

  const counts = { documents: 0, images: 0, other: 0, total: 0, videos: 0 };
  const imageCategories = new Set(["FAVICON", "ICON", "IMAGE", "LOGO", "OG_IMAGE"]);
  const documentCategories = new Set(["COMPANY_PROFILE", "DOCUMENT", "PDF"]);

  for (const row of rows) {
    counts.total += row._count._all;
    if (imageCategories.has(row.category)) counts.images += row._count._all;
    else if (documentCategories.has(row.category)) counts.documents += row._count._all;
    else if (row.category === "VIDEO") counts.videos += row._count._all;
    else counts.other += row._count._all;
  }

  return counts;
}

function startOfRange(now: Date, range: DashboardRange) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (range - 1));
  return start;
}

export function buildDashboardTrend(
  range: DashboardRange,
  now: Date,
  activityDates: readonly Date[],
  requestDates: readonly Date[]
) {
  const start = startOfRange(now, range);
  const entries = Array.from({ length: range }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return { activity: 0, date: date.toISOString().slice(0, 10), requests: 0 };
  });
  const byDate = new Map(entries.map((entry) => [entry.date, entry]));

  for (const createdAt of activityDates) {
    const entry = byDate.get(createdAt.toISOString().slice(0, 10));
    if (entry) entry.activity += 1;
  }
  for (const createdAt of requestDates) {
    const entry = byDate.get(createdAt.toISOString().slice(0, 10));
    if (entry) entry.requests += 1;
  }

  return entries;
}

@Injectable()
export class DashboardService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async overview(permissions: readonly string[], requestedRange = 30, now = new Date()) {
    const range = rangeOptions.includes(requestedRange as DashboardRange)
      ? (requestedRange as DashboardRange)
      : 30;
    const capabilities = {
      audit: hasPermission(permissions, "audit.read"),
      blog: hasPermission(permissions, "blog.read") && hasPermission(permissions, "pages.read"),
      collections: hasPermission(permissions, "pages.read"),
      forms: hasPermission(permissions, "forms.read"),
      media: hasPermission(permissions, "media.read"),
      odoo: hasPermission(permissions, "odoo.read"),
      pages: hasPermission(permissions, "pages.read"),
      pricing: hasPermission(permissions, "pricing.read")
    };
    const rangeStart = startOfRange(now, range);

    const [
      pageGroups,
      blogGroups,
      faqGroups,
      onboardingGroups,
      collectionPages,
      pricingGroups,
      mediaGroups,
      requestGroups,
      odooGroups,
      recentAudit,
      auditTrendRows,
      requestTrendRows
    ] = await Promise.all([
      capabilities.pages
        ? this.prisma.page.groupBy({
            by: ["status"],
            where: { purpose: { notIn: ["FEATURE_DETAIL", "BLOG_POST"] } },
            _count: { _all: true }
          })
        : Promise.resolve(null),
      capabilities.blog
        ? this.prisma.page.groupBy({
            by: ["status"],
            where: { purpose: "BLOG_POST" },
            _count: { _all: true }
          })
        : Promise.resolve(null),
      capabilities.collections
        ? this.prisma.fAQItem.groupBy({ by: ["status"], _count: { _all: true } })
        : Promise.resolve(null),
      capabilities.collections
        ? this.prisma.onboardingVideo.groupBy({ by: ["status"], _count: { _all: true } })
        : Promise.resolve(null),
      capabilities.collections
        ? this.prisma.page.findMany({
            where: {
              purpose: { in: ["FAQ", "ONBOARDING"] },
              parentId: null,
              status: { not: "ARCHIVED" }
            },
            select: { id: true, purpose: true },
            orderBy: [{ updatedAt: "desc" }, { id: "asc" }]
          })
        : Promise.resolve([]),
      capabilities.pricing
        ? this.prisma.pricingPlan.groupBy({ by: ["status"], _count: { _all: true } })
        : Promise.resolve(null),
      capabilities.media
        ? this.prisma.mediaFile.groupBy({
            by: ["category"],
            where: { deletedAt: null },
            _count: { _all: true }
          })
        : Promise.resolve(null),
      capabilities.forms
        ? this.prisma.formSubmission.groupBy({
            by: ["status"],
            where: { quoteStatus: null, odooTest: false },
            _count: { _all: true }
          })
        : Promise.resolve(null),
      capabilities.odoo
        ? this.prisma.odooSyncLog.groupBy({
            by: ["status"],
            where: { simulation: false },
            _count: { _all: true }
          })
        : Promise.resolve(null),
      capabilities.audit
        ? this.prisma.auditLog.findMany({
            orderBy: { createdAt: "desc" },
            select: {
              action: true,
              actorId: true,
              createdAt: true,
              entityId: true,
              entityType: true,
              id: true
            },
            take: 8
          })
        : Promise.resolve([]),
      capabilities.audit
        ? this.prisma.auditLog.findMany({
            where: { createdAt: { gte: rangeStart } },
            select: { createdAt: true }
          })
        : Promise.resolve([]),
      capabilities.forms
        ? this.prisma.formSubmission.findMany({
            where: { quoteStatus: null, odooTest: false, createdAt: { gte: rangeStart } },
            select: { createdAt: true }
          })
        : Promise.resolve([])
    ]);

    const actorIds = [
      ...new Set(recentAudit.map((item) => item.actorId).filter((id): id is string => Boolean(id)))
    ];
    const actors = actorIds.length
      ? await this.prisma.staffUser.findMany({
          where: { id: { in: actorIds } },
          select: { displayName: true, id: true }
        })
      : [];
    const actorNames = new Map(actors.map((actor) => [actor.id, actor.displayName]));

    const pages = countGroups(pageGroups);
    const blog = countGroups(blogGroups);
    const faqs = countGroups(faqGroups);
    const onboarding = countGroups(onboardingGroups);
    const pricing = countGroups(pricingGroups);
    const requests = workflowCounts(requestGroups);
    const odoo = syncCounts(odooGroups);
    const faqPage = collectionPages.find(({ purpose }) => purpose === "FAQ");
    const onboardingPage = collectionPages.find(({ purpose }) => purpose === "ONBOARDING");

    const content = [
      pages ? { ...pages, href: "/pages", key: "pages" as const } : null,
      blog ? { ...blog, href: "/blogs", key: "blog" as const } : null,
      faqs
        ? { ...faqs, href: faqPage ? "/pages/" + faqPage.id : "/pages", key: "faqs" as const }
        : null,
      onboarding
        ? {
            ...onboarding,
            href: onboardingPage ? "/pages/" + onboardingPage.id : "/pages",
            key: "onboarding" as const
          }
        : null,
      pricing ? { ...pricing, href: "/pricing/plans", key: "pricing" as const } : null
    ].filter((item): item is NonNullable<typeof item> => item !== null);

    const attention = [
      pages?.draft
        ? {
            count: pages.draft,
            href: "/pages?status=DRAFT",
            key: "page-drafts" as const,
            severity: "info" as const
          }
        : null,
      blog?.draft
        ? {
            count: blog.draft,
            href: "/blogs?status=DRAFT",
            key: "blog-drafts" as const,
            severity: "info" as const
          }
        : null,
      requests?.new
        ? {
            count: requests.new,
            href: "/forms/requests",
            key: "new-requests" as const,
            severity: "warning" as const
          }
        : null,
      odoo?.failed
        ? {
            count: odoo.failed,
            href: "/forms/odoo?status=FAILED",
            key: "failed-syncs" as const,
            severity: "critical" as const
          }
        : null,
      pricing && (pricing.published < 1 || pricing.published > MAX_PUBLISHED_PRICING_PLANS)
        ? {
            count: pricing.published,
            href: "/pricing/plans",
            key: "pricing-readiness" as const,
            severity: "warning" as const,
            target: MAX_PUBLISHED_PRICING_PLANS
          }
        : null
    ].filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      attention,
      capabilities,
      content,
      generatedAt: now.toISOString(),
      rangeDays: range,
      recentActivity: recentAudit.map((item) => ({
        action: item.action,
        actorDisplayName: item.actorId ? (actorNames.get(item.actorId) ?? null) : null,
        createdAt: item.createdAt.toISOString(),
        entityId: item.entityId,
        entityType: item.entityType,
        id: item.id
      })),
      summary: {
        media: mediaCounts(mediaGroups),
        odoo,
        pages,
        requests
      },
      trend: buildDashboardTrend(
        range,
        now,
        auditTrendRows.map((item) => item.createdAt),
        requestTrendRows.map((item) => item.createdAt)
      ),
      versions: applicationVersions
    };
  }
}
