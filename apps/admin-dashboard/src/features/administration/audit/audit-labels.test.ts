import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "../../../i18n/translator";
import {
  auditChangedFieldLabel,
  auditEntityLabel,
  auditActionLabel,
  auditPermissionLabel,
  auditStatusLabel
} from "./audit-labels";

describe("Audit labels", () => {
  const arabic = createAdminTranslator("ar");

  it("localizes known actions and entities while preserving unknown technical fallbacks", () => {
    expect(auditActionLabel("popup.update", arabic)).toEqual({ known: true, text: "تحديث" });
    expect(auditActionLabel("auth.password_reset_completed", arabic)).toEqual({
      known: true,
      text: "اكتملت إعادة تعيين كلمة المرور"
    });
    expect(auditActionLabel("block.defaults_update", arabic)).toEqual({
      known: true,
      text: "تم تحديث الإعدادات الافتراضية للكتلة"
    });
    expect(auditActionLabel("media.bulk_move", arabic)).toEqual({
      known: true,
      text: "تم نقل عناصر الوسائط دفعة واحدة"
    });
    expect(auditActionLabel("custom.unknown", arabic)).toEqual({
      known: false,
      text: "custom.unknown"
    });
    expect(auditEntityLabel("PopupTypeDefaults", arabic)).toEqual({
      known: true,
      text: "القيم الافتراضية لنوع النافذة"
    });
    expect(auditActionLabel("popup.type_defaults.update", arabic)).toEqual({
      known: true,
      text: "تم حفظ القيم الافتراضية للنافذة"
    });
    expect(auditEntityLabel("PopupCampaign", arabic)).toEqual({
      known: true,
      text: "حملة النافذة المنبثقة"
    });
  });

  it("localizes safe metadata values", () => {
    expect(auditChangedFieldLabel("displayName", arabic)).toEqual({
      known: true,
      text: "الاسم الظاهر"
    });
    expect(auditPermissionLabel("roles.read", arabic)).toEqual({
      known: true,
      text: "عرض الأدوار"
    });
    expect(auditStatusLabel("DISABLED", arabic)).toEqual({ known: true, text: "معطّل" });
  });
});
