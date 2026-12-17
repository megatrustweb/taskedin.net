import { describe, expect, it } from "vitest";

import type { TemplateSummary } from "../../features/page-builder/types";
import { localizeAdminError } from "../../i18n/admin-errors";
import { createAdminTranslator } from "../../i18n/translator";
import {
  localizedPagePurpose,
  localizedPageValue,
  localizedTemplateSelectionLabel
} from "./page-localization";

const template: TemplateSummary = {
  id: "template-1",
  key: "standard",
  nameAr: "قياسي",
  nameEn: "Standard",
  purpose: "STANDARD",
  isSystem: true,
  status: "ACTIVE",
  revision: 1,
  version: 1,
  sectionCount: 3,
  pageCount: 0,
  updatedAt: "2026-09-29T08:00:00.000Z"
};

describe("Page localization", () => {
  it("uses the Admin locale for bilingual values with a safe secondary fallback", () => {
    expect(localizedPageValue("ar", { ar: "الرئيسية", en: "Home" }, "Unavailable")).toBe(
      "الرئيسية"
    );
    expect(localizedPageValue("ar", { en: "Home" }, "Unavailable")).toBe("Home");
  });

  it("renders professional Arabic purpose and template-count labels", () => {
    const translator = createAdminTranslator("ar");

    expect(localizedPagePurpose("STANDARD", translator)).toBe("صفحة عامة");
    expect(localizedTemplateSelectionLabel(template, translator)).toBe("قياسي · ٣ أقسام");
    expect(localizedTemplateSelectionLabel({ ...template, sectionCount: 2 }, translator)).toBe(
      "قياسي · قسمان"
    );
  });

  it("covers the Arabic list, filters, actions, and safe operation errors", () => {
    const translator = createAdminTranslator("ar");

    expect(translator.t("pages.list.title")).toBe("جميع الصفحات");
    expect(translator.t("pages.filters.search")).toBe("ابحث بالعنوان أو المعرّف النصي");
    expect(translator.t("pages.actions.unpublish")).toBe("إلغاء النشر");
    expect(localizeAdminError(new Error("raw API prose"), translator, "pages.errors.save")).toBe(
      "تعذر حفظ الصفحة. حاول مرة أخرى."
    );
  });
});
