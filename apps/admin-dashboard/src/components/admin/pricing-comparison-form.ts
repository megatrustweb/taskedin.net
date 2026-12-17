import {
  pricingPlanKeySchema,
  pricingComparisonCellSchema,
  resolvePricingComparisonValues,
  type PricingComparisonCell
} from "@taskedin/shared-types-validation";
import { validPricingOrder, validPricingText } from "../../features/pricing/pricing-validation";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { AdminTranslator } from "../../i18n/translator";
import type { PricingComparisonRow, PricingPlan } from "../../lib/types";
import type { LocalizedFieldValue } from "../localized-field";

export type CellKind = PricingComparisonCell["kind"];

export interface ComparisonCellForm {
  kind: CellKind;
  text: LocalizedFieldValue;
  value: string;
  suffix: LocalizedFieldValue;
}

export interface ComparisonForm {
  label: LocalizedFieldValue;
  groupKey: string;
  groupLabel: LocalizedFieldValue;
  groupOrdering: string;
  tooltip: LocalizedFieldValue;
  ordering: string;
  cells: Record<string, ComparisonCellForm>;
}

function localized(ar?: string | null, en?: string | null): LocalizedFieldValue {
  return { ar: ar ?? "", en: en ?? "" };
}

export function blankComparisonCell(): ComparisonCellForm {
  return { kind: "missing", text: localized(), value: "", suffix: localized() };
}

function comparisonCellForm(cell?: PricingComparisonCell): ComparisonCellForm {
  if (!cell) return blankComparisonCell();
  if (cell.kind === "text") {
    return { ...blankComparisonCell(), kind: "text", text: localized(cell.ar, cell.en) };
  }
  if (cell.kind === "number") {
    return {
      ...blankComparisonCell(),
      kind: "number",
      value: String(cell.value),
      suffix: localized(cell.suffixAr, cell.suffixEn)
    };
  }
  return { ...blankComparisonCell(), kind: cell.kind };
}

export function blankComparisonForm(plans: PricingPlan[], ordering = 0): ComparisonForm {
  return {
    label: localized(),
    groupKey: "",
    groupLabel: localized(),
    groupOrdering: "0",
    tooltip: localized(),
    ordering: String(ordering),
    cells: Object.fromEntries(plans.map((plan) => [plan.key, blankComparisonCell()]))
  };
}

export function comparisonFormFromRow(
  row: PricingComparisonRow,
  plans: PricingPlan[]
): ComparisonForm {
  const values = resolvePricingComparisonValues(row.values).data;
  return {
    label: localized(row.labelAr, row.labelEn),
    groupKey: values?.group.key ?? "",
    groupLabel: localized(values?.group.labelAr, values?.group.labelEn),
    groupOrdering: String(values?.group.ordering ?? 0),
    tooltip: localized(values?.tooltipAr, values?.tooltipEn),
    ordering: String(row.ordering),
    cells: Object.fromEntries(
      plans.map((plan) => [plan.key, comparisonCellForm(values?.cells[plan.key])])
    )
  };
}

export function comparisonCellPayload(cell: ComparisonCellForm): PricingComparisonCell | null {
  if (cell.kind === "included" || cell.kind === "unavailable" || cell.kind === "missing") {
    return { kind: cell.kind };
  }
  if (cell.kind === "text") {
    if (!cell.text.ar.trim() && !cell.text.en.trim()) return null;
    return { kind: "text", ar: cell.text.ar.trim(), en: cell.text.en.trim() };
  }
  if (!cell.value.trim()) return null;
  const value = Number(cell.value);
  if (!Number.isFinite(value) || value < 0) return null;
  return {
    kind: "number",
    value,
    ...(cell.suffix.ar.trim() ? { suffixAr: cell.suffix.ar.trim() } : {}),
    ...(cell.suffix.en.trim() ? { suffixEn: cell.suffix.en.trim() } : {})
  };
}

export function comparisonCellSummary(
  cell: PricingComparisonCell | undefined,
  translator: Pick<AdminTranslator, "locale" | "number" | "t">
) {
  if (!cell || cell.kind === "missing") return translator.t("pricing.comparison.cell.missing");
  if (cell.kind === "included") return translator.t("pricing.comparison.cell.included");
  if (cell.kind === "unavailable") return translator.t("pricing.comparison.cell.unavailable");
  if (cell.kind === "text") {
    return (
      (translator.locale === "ar" ? cell.ar || cell.en : cell.en || cell.ar) ||
      translator.t("pricing.comparison.cell.missing")
    );
  }
  const suffix =
    (translator.locale === "ar"
      ? cell.suffixAr || cell.suffixEn
      : cell.suffixEn || cell.suffixAr) ?? "";
  return `${translator.number(cell.value)}${suffix}`;
}

export function comparisonValidationKey(form: ComparisonForm): AdminMessageKey | null {
  if (
    !form.label.ar.trim() ||
    !form.label.en.trim() ||
    !form.groupKey.trim() ||
    !form.groupLabel.ar.trim() ||
    !form.groupLabel.en.trim()
  ) {
    return "pricing.comparison.validation.identity";
  }
  if (!pricingPlanKeySchema.safeParse(form.groupKey).success) return "pricing.validation.key";
  if (!validPricingText(form.label, form.groupLabel, form.tooltip))
    return "pricing.validation.malformed";
  if (
    Object.values(form.cells).some(
      (cell) => !pricingComparisonCellSchema.safeParse(comparisonCellPayload(cell)).success
    )
  )
    return "pricing.comparison.validation.typedCell";
  if (!validPricingOrder(form.groupOrdering, 10000) || !validPricingOrder(form.ordering))
    return "pricing.comparison.validation.order";
  return null;
}

export function comparisonPayload(form: ComparisonForm) {
  return {
    labelAr: form.label.ar.trim(),
    labelEn: form.label.en.trim(),
    group: form.groupKey.trim(),
    groupLabelAr: form.groupLabel.ar.trim(),
    groupLabelEn: form.groupLabel.en.trim(),
    groupOrdering: Number(form.groupOrdering),
    tooltipAr: form.tooltip.ar.trim() || null,
    tooltipEn: form.tooltip.en.trim() || null,
    values: Object.fromEntries(
      Object.entries(form.cells).map(([key, cell]) => [key, comparisonCellPayload(cell)])
    ),
    ordering: Number(form.ordering)
  };
}
