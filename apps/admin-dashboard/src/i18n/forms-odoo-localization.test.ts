import { describe, expect, it } from "vitest";

import { localizeAdminError } from "./admin-errors";
import { createAdminTranslator } from "./translator";

describe("Forms and Odoo localization", () => {
  const arabic = createAdminTranslator("ar");

  it("uses professional Arabic for request list, detail, types, and export workflows", () => {
    expect(arabic.t("forms.requests.title" as never)).toBe("طلبات الخدمة");
    expect(arabic.t("forms.requestDetail.title" as never)).toBe("تفاصيل طلب الخدمة");
    expect(arabic.t("forms.requestTypes.title" as never)).toBe("أنواع طلبات الخدمة");
    expect(arabic.t("forms.export.title" as never)).toBe("تصدير طلبات الخدمة");
    expect(arabic.t("forms.requests.feedback.statusUpdated" as never)).toBe("تم تحديث حالة الطلب.");
  });

  it("localizes Odoo health, logs, queue, mapping, settings, and retry feedback", () => {
    expect(arabic.t("odoo.dashboard.title" as never)).toBe("تكامل Odoo");
    expect(arabic.t("odoo.logs.title" as never)).toBe("سجل مزامنة Odoo");
    expect(arabic.t("odoo.logs.failedTitle" as never)).toBe("عمليات Odoo المتعثرة");
    expect(arabic.t("odoo.mapping.title" as never)).toBe("ربط الحقول مع Odoo");
    expect(arabic.t("odoo.settings.title" as never)).toBe("إعدادات Odoo");
    expect(arabic.t("odoo.logs.feedback.retryRequested" as never)).toBe(
      "تم إرسال طلب إعادة المحاولة."
    );
  });

  it("supports Arabic plural counts for requests and Odoo logs", () => {
    expect(arabic.plural("forms.requests.count" as never, 0)).toBe("لا توجد طلبات");
    expect(arabic.plural("forms.requests.count" as never, 2)).toBe("طلبان");
    expect(arabic.plural("forms.requests.count" as never, 7)).toBe("٧ طلبات");
    expect(arabic.plural("odoo.logs.count" as never, 3)).toBe("٣ سجلات مزامنة");
  });

  it("uses safe localized permission and operation-specific failure messages", () => {
    expect(localizeAdminError({ status: 403 }, arabic, "forms.errors.loadRequests" as never)).toBe(
      "ليست لديك صلاحية لإتمام هذا الإجراء."
    );
    expect(arabic.t("forms.errors.loadRequests" as never)).toContain("تعذر تحميل");
    expect(arabic.t("odoo.errors.retry" as never)).toContain("تعذر إرسال");
  });
});
