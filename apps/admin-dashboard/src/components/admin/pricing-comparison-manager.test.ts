import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "../../i18n/translator";
import {
  blankComparisonCell,
  comparisonCellPayload,
  comparisonCellSummary,
  comparisonValidationKey
} from "./pricing-comparison-manager";

describe("PricingComparisonManager localization", () => {
  it("preserves stable typed-cell modes and rejects incomplete typed values", () => {
    expect(comparisonCellPayload({ ...blankComparisonCell(), kind: "included" })).toEqual({
      kind: "included"
    });
    expect(comparisonCellPayload({ ...blankComparisonCell(), kind: "text" })).toBeNull();
    expect(
      comparisonCellPayload({ ...blankComparisonCell(), kind: "number", value: "-1" })
    ).toBeNull();
  });

  it("localizes cell summaries without changing the stored cell", () => {
    const arabic = createAdminTranslator("ar");
    const cell = { kind: "included" as const };

    expect(comparisonCellSummary(cell, arabic)).toBe("مشمولة");
    expect(cell).toEqual({ kind: "included" });
    expect(comparisonCellSummary({ kind: "missing" }, arabic)).toBe("غير محدد");
  });

  it("validates row identity and localizes all comparison cell modes", () => {
    const form = {
      label: { ar: "", en: "" },
      groupKey: "",
      groupLabel: { ar: "", en: "" },
      groupOrdering: "0",
      tooltip: { ar: "", en: "" },
      ordering: "0",
      cells: {}
    };
    expect(comparisonValidationKey(form)).toBe("pricing.comparison.validation.identity");

    form.label = { ar: "التكاملات", en: "Integrations" };
    form.groupKey = "integrations";
    form.groupLabel = { ar: "القدرات", en: "Capabilities" };
    form.ordering = "-1";
    expect(comparisonValidationKey(form)).toBe("pricing.comparison.validation.order");

    const arabic = createAdminTranslator("ar");
    expect(arabic.t("pricing.comparison.cell.included" as never)).toBe("مشمولة");
    expect(arabic.t("pricing.comparison.cell.unavailable" as never)).toBe("غير متاحة");
    expect(arabic.t("pricing.comparison.cell.missing" as never)).toBe("غير محدد");
    expect(arabic.t("pricing.comparison.cell.text" as never)).toBe("نص مترجم");
    expect(arabic.t("pricing.comparison.cell.number" as never)).toBe("رقم");
  });
});
