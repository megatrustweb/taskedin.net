import { describe, expect, it, vi } from "vitest";
import { dashboardVersions } from "../config/application-versions.js";
import { buildDashboardTrend, DashboardService } from "./dashboard.service.js";

function createPrismaMock() {
  return {
    auditLog: { findMany: vi.fn().mockResolvedValue([]) },
    blogPost: { groupBy: vi.fn().mockResolvedValue([]) },
    fAQItem: { groupBy: vi.fn().mockResolvedValue([]) },
    formSubmission: {
      findMany: vi.fn().mockResolvedValue([]),
      groupBy: vi.fn().mockResolvedValue([])
    },
    mediaFile: { groupBy: vi.fn().mockResolvedValue([]) },
    onboardingVideo: { groupBy: vi.fn().mockResolvedValue([]) },
    odooSyncLog: { groupBy: vi.fn().mockResolvedValue([]) },
    page: { groupBy: vi.fn().mockResolvedValue([]), findMany: vi.fn().mockResolvedValue([]) },
    pricingPlan: { groupBy: vi.fn().mockResolvedValue([]) },
    staffUser: { findMany: vi.fn().mockResolvedValue([]) }
  };
}

describe("DashboardService", () => {
  it("buckets activity and requests into a complete UTC date range", () => {
    const trend = buildDashboardTrend(
      7,
      new Date("2026-08-13T15:00:00.000Z"),
      [new Date("2026-08-07T08:00:00.000Z"), new Date("2026-08-13T12:00:00.000Z")],
      [new Date("2026-08-13T13:00:00.000Z")]
    );

    expect(trend).toHaveLength(7);
    expect(trend[0]).toEqual({ activity: 1, date: "2026-08-07", requests: 0 });
    expect(trend[6]).toEqual({ activity: 1, date: "2026-08-13", requests: 1 });
  });

  it("returns only sections the authenticated staff member may read", async () => {
    const prisma = createPrismaMock();
    prisma.page.groupBy.mockResolvedValue([
      { status: "DRAFT", _count: { _all: 2 } },
      { status: "PUBLISHED", _count: { _all: 5 } }
    ]);
    const service = new DashboardService(prisma as never);

    const result = await service.overview(["pages.read"], 7, new Date("2026-08-13T15:00:00.000Z"));

    expect(result.summary.pages).toEqual({ archived: 0, draft: 2, published: 5, total: 7 });
    expect(result.summary.media).toBeNull();
    expect(result.summary.requests).toBeNull();
    expect(result.versions).toEqual(dashboardVersions(process.env));
    expect(result.content.map((item) => item.key)).toEqual(["pages", "faqs", "onboarding"]);
    expect(prisma.mediaFile.groupBy).not.toHaveBeenCalled();
    expect(prisma.formSubmission.groupBy).not.toHaveBeenCalled();
    expect(prisma.auditLog.findMany).not.toHaveBeenCalled();
    expect(prisma.pricingPlan.groupBy).not.toHaveBeenCalled();
  });

  it.each([0, 1, 2, 3, 4, 5, 6])(
    "checks pricing readiness for %i published plans independently of drafts",
    async (published) => {
      const prisma = createPrismaMock();
      prisma.pricingPlan.groupBy.mockResolvedValue([
        { status: "DRAFT", _count: { _all: 2 } },
        { status: "PUBLISHED", _count: { _all: published } }
      ]);
      const service = new DashboardService(prisma as never);
      const result = await service.overview(["pricing.read"], 7);
      const warning = result.attention.find((item) => item.key === "pricing-readiness");
      if (published === 0 || published > 5)
        expect(warning).toMatchObject({ count: published, target: 5 });
      else expect(warning).toBeUndefined();
    }
  );

  it("calculates operational health and attention items from aggregate data", async () => {
    const prisma = createPrismaMock();
    prisma.formSubmission.groupBy.mockResolvedValue([
      { status: "NEW", _count: { _all: 4 } },
      { status: "IN_PROGRESS", _count: { _all: 2 } },
      { status: "RESOLVED", _count: { _all: 8 } }
    ]);
    prisma.formSubmission.findMany.mockResolvedValue([
      { createdAt: new Date("2026-08-13T10:00:00.000Z") }
    ]);
    prisma.odooSyncLog.groupBy.mockResolvedValue([
      { status: "SUCCESS", _count: { _all: 9 } },
      { status: "FAILED", _count: { _all: 1 } },
      { status: "RETRYING", _count: { _all: 2 } }
    ]);
    const service = new DashboardService(prisma as never);

    const result = await service.overview(
      ["forms.read", "odoo.read"],
      7,
      new Date("2026-08-13T15:00:00.000Z")
    );

    expect(result.summary.requests).toMatchObject({ new: 4, open: 6, resolved: 8, total: 14 });
    expect(prisma.formSubmission.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { quoteStatus: null, odooTest: false } })
    );
    expect(prisma.formSubmission.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ quoteStatus: null }) })
    );
    expect(prisma.odooSyncLog.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { simulation: false } })
    );
    expect(result.summary.odoo).toMatchObject({
      failed: 1,
      retrying: 2,
      success: 9,
      successRate: 90
    });
    expect(result.attention.map((item) => item.key)).toEqual(["new-requests", "failed-syncs"]);
    expect(result.trend.at(-1)).toMatchObject({ requests: 1 });
  });
});
