import { describe, expect, it } from "vitest";

import { getAdminDomainLabelKey } from "../../i18n/domain-labels";
import { createAdminTranslator } from "../../i18n/translator";
import {
  localizedBlockName,
  localizedPageTitle,
  pageBuilderError,
  pageBuilderStatusLabel,
  pagePurposeLabel,
  templateKindLabel
} from "./page-builder-localization";

const identity = { nameAr: "واجهة القرارات", nameEn: "Decision overview" };
const page = { titleAr: "من نحن", titleEn: "About" };

describe("Page Builder localization", () => {
  it("maps stable Page Builder states and identity at render time", () => {
    const ar = createAdminTranslator("ar");
    const en = createAdminTranslator("en");

    expect(localizedBlockName(identity, ar.locale)).toBe("واجهة القرارات");
    expect(localizedBlockName(identity, en.locale)).toBe("Decision overview");
    expect(localizedPageTitle(page, ar.locale)).toBe("من نحن");
    expect(pageBuilderStatusLabel("ACTIVE", ar)).toBe("نشط");
    expect(pagePurposeLabel("FEATURE_DETAIL", ar)).toBe("تفاصيل الميزة");
    expect(templateKindLabel(true, ar)).toBe("نظامي");
    expect(getAdminDomainLabelKey("viewport.desktop")).toBe("pageBuilder.preview.viewport.desktop");
    expect(getAdminDomainLabelKey("pageBuilderInsertion.BEFORE")).toBe(
      "pageBuilder.composition.addBefore"
    );
  });

  it("uses Arabic plural forms and safe operation fallbacks", () => {
    const ar = createAdminTranslator("ar");

    expect(ar.plural("pageBuilder.templates.sectionCount", 0)).toBe("بلا أقسام");
    expect(ar.plural("pageBuilder.templates.sectionCount", 1)).toBe("قسم واحد");
    expect(ar.plural("pageBuilder.templates.sectionCount", 2)).toBe("قسمان");
    expect(ar.plural("pageBuilder.templates.sectionCount", 7)).toBe("٧ أقسام");
    expect(
      pageBuilderError(new Error("raw upstream prose"), ar, "pageBuilder.templates.error.save")
    ).toBe("تعذر حفظ القالب. حاول مرة أخرى.");
  });

  it("keeps professional Arabic wording for irreversible and snapshot operations", () => {
    const ar = createAdminTranslator("ar");

    expect(ar.t("pageBuilder.page.template.apply.description")).toContain("لقطة مستقلة");
    expect(ar.t("pageBuilder.deletion.irreversible")).toContain("لا يمكن التراجع");
    expect(ar.t("pageBuilder.blocks.defaults.futureNotice")).toContain("الإضافات المستقبلية");
  });
});
