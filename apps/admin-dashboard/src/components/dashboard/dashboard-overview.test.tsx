import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import type { AuthenticatedStaff } from "../../lib/types";
import type { DashboardOverview } from "../../lib/types";
import { DashboardContentSkeleton } from "./dashboard-content-skeleton";
import { DashboardOverviewView } from "./dashboard-overview";

const overview: DashboardOverview = {
  generatedAt: "2026-08-21T09:30:00.000Z",
  rangeDays: 30,
  versions: { admin: "1.0.0", api: "1.0.0", public: "1.0.0" },
  capabilities: {
    audit: false,
    blog: false,
    collections: false,
    forms: false,
    media: false,
    odoo: false,
    pages: false,
    pricing: false
  },
  summary: { pages: null, media: null, requests: null, odoo: null },
  content: [],
  trend: [],
  attention: [],
  recentActivity: []
};

const populatedOverview: DashboardOverview = {
  ...overview,
  capabilities: {
    audit: true,
    blog: true,
    collections: true,
    forms: true,
    media: true,
    odoo: true,
    pages: true,
    pricing: true
  },
  summary: {
    pages: { total: 12, published: 8, draft: 3, archived: 1 },
    media: { total: 40, images: 30, videos: 5, documents: 4, other: 1 },
    requests: { total: 7, new: 2, inProgress: 3, resolved: 2, open: 5 },
    odoo: { total: 10, pending: 1, retrying: 1, success: 7, failed: 1, successRate: 70 }
  },
  content: [{ key: "pages", href: "/pages", total: 12, published: 8, draft: 3, archived: 1 }],
  trend: [
    { date: "2026-08-20", activity: 4, requests: 2 },
    { date: "2026-08-21", activity: 6, requests: 3 }
  ],
  attention: [
    { key: "page-drafts", count: 2, href: "/pages", severity: "warning" },
    {
      key: "pricing-readiness",
      count: 0,
      target: 5,
      href: "/pricing/plans",
      severity: "warning"
    }
  ],
  recentActivity: [
    {
      id: "audit-1",
      action: "cms.page_published",
      entityType: "Page",
      actorDisplayName: "ليلى أحمد",
      createdAt: "2026-08-21T08:30:00.000Z"
    },
    {
      id: "audit-2",
      action: "navigation.item_updated",
      entityType: "NavigationItem",
      actorDisplayName: null,
      createdAt: "2026-08-21T07:00:00.000Z"
    }
  ]
};

const staff: AuthenticatedStaff = {
  id: "staff-1",
  email: "layla@example.test",
  displayName: "ليلى أحمد",
  status: "ACTIVE",
  role: null,
  roles: [],
  permissions: ["pages.write", "forms.read"],
  version: 1
};

describe("DashboardOverviewView", () => {
  it("uses the personalized welcome as the page's primary heading", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <DashboardOverviewView
          data={overview}
          onRangeChange={vi.fn()}
          onRefresh={vi.fn()}
          range={30}
          refreshing={false}
          staff={null}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("<h1>Welcome back, Admin.</h1>");
    expect(markup).not.toContain("<h2>Welcome back, Admin.</h2>");
  });

  it("localizes populated operational data, numbers, dates, ranges, and actions in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <DashboardOverviewView
          data={populatedOverview}
          onRangeChange={vi.fn()}
          onRefresh={vi.fn()}
          range={30}
          refreshing={false}
          staff={staff}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("<h1>مرحبًا بعودتك، ليلى.</h1>");
    expect(markup).toContain("الصفحات المنشورة");
    expect(markup).toContain("٨");
    expect(markup).toContain("٧ أيام");
    expect(markup).toContain("٣٠ يومًا");
    expect(markup).toContain("٩٠ يومًا");
    expect(markup).toContain("صفحتان لم تُنشرا بعد.");
    expect(markup).toContain("انشر من باقة واحدة إلى ٥ باقات.");
    expect(markup).toContain("نشر صفحة");
    expect(markup).toContain("navigation.item_updated");
    expect(markup).not.toContain("Navigation item updated");
    expect(markup).toContain('dir="ltr">navigation.item_updated</bdi>');
    expect(markup).toContain('aria-label="تحديث بيانات لوحة التحكم"');
    expect(markup).toContain("طلبات الخدمة");
    expect(markup).toContain("المنشور");
  });

  it("localizes restricted, empty, unavailable, and refreshing states", () => {
    const restricted = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <DashboardOverviewView
          data={overview}
          onRangeChange={vi.fn()}
          onRefresh={vi.fn()}
          range={7}
          refreshing
          staff={null}
        />
      </AdminI18nTestProvider>
    );
    const loading = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <DashboardContentSkeleton />
      </AdminI18nTestProvider>
    );
    const unavailable = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <DashboardOverviewView
          data={{
            ...populatedOverview,
            summary: {
              ...populatedOverview.summary,
              odoo: { ...populatedOverview.summary.odoo!, successRate: null }
            }
          }}
          onRangeChange={vi.fn()}
          onRefresh={vi.fn()}
          range={90}
          refreshing={false}
          staff={staff}
        />
      </AdminI18nTestProvider>
    );

    expect(restricted).toContain('aria-label="جارٍ تحديث بيانات لوحة التحكم"');
    expect(restricted).toContain("تظهر اتجاهات النشاط عندما يسمح دورك");
    expect(restricted).toContain("لا تتوفر مجموعات محتوى يمكنك عرضها.");
    expect(restricted).toContain("تظهر حالة الطلبات وتكامل Odoo عندما يسمح دورك");
    expect(restricted).toContain("لا توجد مهام عاجلة");
    expect(loading).toContain('aria-label="جارٍ تحميل نظرة عامة على لوحة التحكم"');
    expect(unavailable).toContain("غير متاح");
  });
});
