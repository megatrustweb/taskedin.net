import { describe, expect, it } from "vitest";
import { createAdminTranslator } from "../../i18n/translator";
import {
  dashboardAttentionLabelKeys,
  dashboardContentLabelKeys,
  formatDashboardAttention,
  formatDashboardAction,
  formatDashboardContentLabel,
  getDashboardFirstName,
  getDashboardQuickActions
} from "./dashboard-config";

describe("dashboard configuration", () => {
  it("shows quick actions only when their backend permission is present", () => {
    const actions = getDashboardQuickActions(["pages.write", "forms.read"]);
    expect(actions.map((item) => item.key)).toEqual(["new-page", "review-requests"]);
    expect(actions[0]).toMatchObject({
      titleKey: "dashboard.quickActions.newPage.title",
      descriptionKey: "dashboard.quickActions.newPage.description"
    });
  });

  it("formats known audit keys and preserves unknown technical keys", () => {
    expect(formatDashboardAction("odoo.retry_requested", createAdminTranslator("en"))).toBe(
      "Requested an Odoo retry"
    );
    expect(formatDashboardAction("odoo.retry_requested", createAdminTranslator("ar"))).toBe(
      "طلب إعادة محاولة المزامنة مع Odoo"
    );
    expect(formatDashboardAction("navigation.item_updated", createAdminTranslator("ar"))).toBe(
      "navigation.item_updated"
    );
  });

  it("uses the authenticated admin first name in the welcome message", () => {
    expect(getDashboardFirstName("  Local Super Admin  ")).toBe("Local");
    expect(getDashboardFirstName(" ", "المسؤول")).toBe("المسؤول");
  });

  it("keeps content and attention configuration as stable message keys", () => {
    expect(dashboardContentLabelKeys.pages).toBe("dashboard.content.pages");
    expect(dashboardAttentionLabelKeys["page-drafts"].titleKey).toBe(
      "dashboard.attention.pageDrafts.title"
    );
    expect(Object.values(dashboardContentLabelKeys)).not.toContain("Pages");
  });

  it("renders professional localized content and attention labels with plurals", () => {
    const english = createAdminTranslator("en");
    const arabic = createAdminTranslator("ar");
    expect(formatDashboardContentLabel("pricing", arabic)).toBe("خطط الأسعار");
    expect(arabic.t("dashboard.error.load")).toBe("تعذر تحميل ملخص لوحة التحكم. حاول مرة أخرى.");
    expect(
      formatDashboardAttention(
        { key: "page-drafts", count: 1, href: "/pages", severity: "warning" },
        english
      )
    ).toEqual({ title: "Page drafts", description: "1 page is not published." });
    expect(
      formatDashboardAttention(
        { key: "page-drafts", count: 2, href: "/pages", severity: "warning" },
        arabic
      )
    ).toEqual({ title: "مسودات الصفحات", description: "صفحتان لم تُنشرا بعد." });
  });
});
