import { describe, expect, it } from "vitest";

import { localizeAdminError } from "../../i18n/admin-errors";
import { createAdminTranslator } from "../../i18n/translator";
import {
  localizedNamedPopupAction,
  localizedPopupName,
  localizedPopupStatus,
  localizedPopupTarget,
  popupActionErrorKey,
  popupIssueMessageKey,
  popupPreviewErrorKey
} from "./popup-localization";

describe("popup localization", () => {
  it("uses locale-aware campaign identity and stable lifecycle labels", () => {
    const translator = createAdminTranslator("ar");
    const popup = { nameAr: "حملة اليوم الوطني", nameEn: "National Day" };

    expect(localizedPopupName("ar", popup, "غير متاح")).toBe("حملة اليوم الوطني");
    expect(localizedPopupStatus("ACTIVE", translator)).toBe("نشط");
    expect(localizedPopupTarget("SELECTED_PAGES", translator)).toBe("صفحات محددة");
    expect(localizedNamedPopupAction("deactivate", popup.nameAr, translator)).toBe(
      "إلغاء تفعيل النافذة: حملة اليوم الوطني"
    );
    expect(popupActionErrorKey("reset")).toBe("popups.errors.reset");
  });

  it("maps validation paths and preview failures without exposing raw server prose", () => {
    const translator = createAdminTranslator("ar");

    expect(popupIssueMessageKey(["contentAr", "headline"])).toBe("popups.validation.content");
    expect(popupIssueMessageKey("targetPageIds.0")).toBe("popups.validation.targeting");
    expect(popupPreviewErrorKey(new Error("popups.preview.errors.image"))).toBe(
      "popups.preview.errors.image"
    );
    expect(localizeAdminError(new Error("raw API prose"), translator, "popups.errors.save")).toBe(
      "تعذر حفظ النافذة المنبثقة. حاول مرة أخرى."
    );
  });

  it("applies Arabic plurals and number formatting to campaign counts", () => {
    const translator = createAdminTranslator("ar");

    expect(translator.plural("popups.target.selectedCount", 2)).toBe("صفحتان محددتان");
    expect(translator.plural("popups.target.selectedCount", 3)).toBe("٣ صفحات محددة");
    expect(translator.plural("popups.table.seconds", 3)).toBe("٣ ثوانٍ");
    expect(translator.plural("popups.feedback.updatedCount", 2)).toBe("تم تحديث نافذتين منبثقتين");
  });

  it("covers professional Arabic list, filter, destructive, and unsaved-change copy", () => {
    const { t } = createAdminTranslator("ar");

    expect(t("popups.list.title")).toBe("النوافذ المنبثقة");
    expect(t("popups.filters.search")).toBe("ابحث باسم النافذة المنبثقة");
    expect(t("popups.direction.descending")).toBe("تنازلي");
    expect(t("popups.actions.resetDismissal")).toBe("إعادة ضبط عدم الإظهار");
    expect(t("popups.unsaved.confirm")).toBe("هل تريد تجاهل التغييرات غير المحفوظة؟");
  });
});
