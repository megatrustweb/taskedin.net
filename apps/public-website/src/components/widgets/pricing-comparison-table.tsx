import type { PricingComparisonCell } from "@taskedin/shared-types-validation";
import { HelpCircle, Minus } from "lucide-react";

import { localizedString } from "../../lib/i18n";
import { formatLocalizedNumber } from "../../lib/localized-number";
import { ChecklistMark } from "../ui/checklist-mark";
import { LocalizedTextWithNumbers } from "../ui/localized-number";
import { contentText } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

function comparisonCell(
  cell: PricingComparisonCell | undefined,
  language: WidgetBlockProps["language"],
  missingLabel: string
) {
  if (!cell || cell.kind === "missing") {
    return <span className="pricing-comparison__missing">{missingLabel}</span>;
  }
  if (cell.kind === "included") {
    return (
      <span
        aria-label={language === "ar" ? "مشمول" : "Included"}
        className="pricing-comparison__included"
        role="img"
      >
        <ChecklistMark />
      </span>
    );
  }
  if (cell.kind === "unavailable") {
    return (
      <span
        aria-label={language === "ar" ? "غير متاح" : "Unavailable"}
        className="pricing-comparison__unavailable"
        role="img"
      >
        <Minus aria-hidden size={22} />
      </span>
    );
  }
  if (cell.kind === "text") return localizedString(language, cell);
  const suffix = language === "ar" ? cell.suffixAr : cell.suffixEn;
  return (
    <LocalizedTextWithNumbers
      language={language}
      text={`${formatLocalizedNumber(cell.value, language)}${suffix ? ` ${suffix}` : ""}`}
    />
  );
}

export function PricingComparisonTable(props: Readonly<WidgetBlockProps>) {
  const { collections, language, widget } = props;
  const plans = collections.pricing.plans;
  const rows = collections.pricing.comparisonRows;
  const groups = new Map<
    string,
    { key: string; label: string; ordering: number; rows: typeof rows }
  >();
  for (const row of rows) {
    const group = row.values.group;
    const existing = groups.get(group.key);
    if (existing) existing.rows.push(row);
    else {
      groups.set(group.key, {
        key: group.key,
        label: localizedString(language, { ar: group.labelAr, en: group.labelEn }),
        ordering: group.ordering,
        rows: [row]
      });
    }
  }
  const orderedGroups = [...groups.values()].sort((a, b) => a.ordering - b.ordering);
  const featureLabel =
    contentText(widget, "featureColumnLabel") || (language === "ar" ? "الميزة" : "Feature");
  const missingLabel =
    contentText(widget, "missingValueLabel") || (language === "ar" ? "غير متاح" : "Not available");
  return plans.length && rows.length ? (
    <>
      <p className="pricing-comparison__scroll-hint">{contentText(widget, "scrollInstruction")}</p>
      <div
        aria-labelledby={
          contentText(widget, "title", "heading") ? `${widget.id}-heading` : undefined
        }
        className="pricing-comparison__scroller"
        role="group"
        tabIndex={0}
      >
        <table className="pricing-comparison__table">
          <thead>
            <tr>
              <th scope="col">{featureLabel}</th>
              {plans.map((plan) => (
                <th data-popular={plan.isMostPopular || undefined} key={plan.key} scope="col">
                  {localizedString(language, { ar: plan.nameAr, en: plan.nameEn })}
                </th>
              ))}
            </tr>
          </thead>
          {orderedGroups.map((group) => (
            <tbody key={group.key}>
              <tr className="pricing-comparison__group">
                <th colSpan={plans.length + 1} scope="colgroup">
                  <span>{group.label}</span>
                </th>
              </tr>
              {group.rows.map((row) => {
                const tooltip = localizedString(language, {
                  ar: row.values.tooltipAr,
                  en: row.values.tooltipEn
                });
                return (
                  <tr key={row.id}>
                    <th scope="row">
                      <span>{localizedString(language, { ar: row.labelAr, en: row.labelEn })}</span>
                      {tooltip ? (
                        <span className="pricing-comparison__tooltip" title={tooltip}>
                          <HelpCircle aria-hidden size={17} />
                          <span className="sr-only">{tooltip}</span>
                        </span>
                      ) : null}
                    </th>
                    {plans.map((plan) => (
                      <td data-popular={plan.isMostPopular || undefined} key={plan.key}>
                        {comparisonCell(row.values.cells[plan.key], language, missingLabel)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </>
  ) : null;
}
