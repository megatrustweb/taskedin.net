import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "./translator";
import {
  adminDomainLabelKeys,
  formatAdminDomainLabel,
  getAdminDomainLabelKey
} from "./domain-labels";

describe("Admin domain labels", () => {
  it("maps stable status, page-purpose, permission, and action keys to message keys", () => {
    expect(getAdminDomainLabelKey("status.PUBLISHED")).toBe("common.domain.status.published");
    expect(getAdminDomainLabelKey("pagePurpose.FEATURE_DETAIL")).toBe(
      "common.domain.pagePurpose.featureDetail"
    );
    expect(getAdminDomainLabelKey("permission.pages.publish")).toBe(
      "common.domain.permission.pagesPublish"
    );
    expect(getAdminDomainLabelKey("action.ARCHIVE")).toBe("common.actions.archive");
    expect(getAdminDomainLabelKey("popupTarget.SELECTED_PAGES")).toBe("popups.target.selected");
    expect(getAdminDomainLabelKey("billingCycle.YEARLY")).toBe("pricing.billing.yearly");
    expect(getAdminDomainLabelKey("comparisonCell.NUMBER")).toBe("pricing.comparison.cell.number");
    expect(formatAdminDomainLabel("action.UNPUBLISH", createAdminTranslator("ar"))).toBe(
      "إلغاء النشر"
    );
    expect(Object.keys(adminDomainLabelKeys)).not.toContain("Published");
  });

  it("renders professional English and Arabic without changing the domain value", () => {
    expect(formatAdminDomainLabel("status.DRAFT", createAdminTranslator("en"))).toBe("Draft");
    expect(formatAdminDomainLabel("status.DRAFT", createAdminTranslator("ar"))).toBe("مسودة");
    expect(formatAdminDomainLabel("permission.staff.manage", createAdminTranslator("ar"))).toBe(
      "إدارة فريق العمل"
    );
    expect(formatAdminDomainLabel("contentVisibility.VISIBLE", createAdminTranslator("ar"))).toBe(
      "ظاهرة في الموقع"
    );
    expect(formatAdminDomainLabel("searchIndex.NO_INDEX", createAdminTranslator("ar"))).toBe(
      "منع الفهرسة في محركات البحث"
    );
    expect(formatAdminDomainLabel("billingCycle.MONTHLY", createAdminTranslator("ar"))).toBe(
      "شهري"
    );
    expect(formatAdminDomainLabel("comparisonCell.TEXT", createAdminTranslator("ar"))).toBe(
      "نص مترجم"
    );
  });
});
