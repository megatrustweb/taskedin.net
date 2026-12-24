"use client";

import type { ComparisonRow, PricingComparisonCell } from "@taskedin/shared-types-validation";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { FeatureMetadata, PricingPlan } from "../../lib/types";
import { LocalizedField } from "../localized-field";
import { SearchableSelect } from "../searchable-select";
import { BlockIconPicker } from "./block-icon-picker";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { Field, SelectInput, TextInput } from "../ui";
import styles from "./pricing-block.module.css";

const choices = ["included", "unavailable", "missing", "number", "text"] as const;

export function newComparisonCell(kind: PricingComparisonCell["kind"]): PricingComparisonCell {
  if (kind === "number") return { kind, value: 0 };
  if (kind === "text") return { kind, ar: "", en: "" };
  return { kind };
}

function Cell({
  cell,
  onChange,
  name,
  popular
}: Readonly<{
  cell: PricingComparisonCell;
  onChange: (next: PricingComparisonCell) => void;
  name: string;
  popular: boolean;
}>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.cell} data-popular={popular}>
      <Field label={name}>
        <SelectInput
          value={cell.kind}
          onChange={(event) => {
            const kind = choices.find((v) => v === event.currentTarget.value);
            if (kind) onChange(newComparisonCell(kind));
          }}
        >
          {choices.map((kind) => (
            <option value={kind} key={kind}>
              {t(`widgets.pricing.${kind}`)}
            </option>
          ))}
        </SelectInput>
      </Field>
      {cell.kind === "number" && (
        <>
          <Field label={t("widgets.pricing.amount")}>
            <TextInput
              type="number"
              min={0}
              step="1"
              value={cell.value}
              onChange={(event) => onChange({ ...cell, value: Number(event.currentTarget.value) })}
            />
          </Field>
          <LocalizedField
            label={t("widgets.pricing.suffix")}
            value={{ ar: cell.suffixAr ?? "", en: cell.suffixEn ?? "" }}
            onChange={(lang, next) =>
              onChange({ ...cell, [lang === "ar" ? "suffixAr" : "suffixEn"]: next })
            }
          />
        </>
      )}
      {cell.kind === "text" && (
        <LocalizedField
          label={t("widgets.pricing.amount")}
          value={{ ar: cell.ar, en: cell.en }}
          onChange={(lang, next) => onChange({ ...cell, [lang]: next })}
        />
      )}
    </div>
  );
}

export function ComparisonRowFields({
  row,
  features,
  plans,
  update
}: Readonly<{
  row: ComparisonRow;
  features: FeatureMetadata[];
  plans: PricingPlan[];
  update: (next: ComparisonRow) => void;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const ar = locale === "ar";
  const { featureId, ...manual } = row;
  delete manual.iconMediaId;
  return (
    <div className={styles.matrix}>
      <div className={styles.contents}>
        <SearchableSelect
          label={t("widgets.pricing.fromFeature")}
          value={featureId ?? ""}
          options={[
            { value: "", label: t("widgets.pricing.manual") },
            ...features.map((item) => ({
              value: item.id,
              label: ar ? item.nameAr || item.page.titleAr : item.nameEn || item.page.titleEn,
              keywords: ar ? item.nameEn || item.page.titleEn : item.nameAr || item.page.titleAr
            }))
          ]}
          onChange={(id) => {
            const feature = features.find((item) => item.id === id);
            update(
              feature
                ? {
                    ...manual,
                    featureId: feature.id,
                    labelAr: feature.nameAr || feature.page.titleAr,
                    labelEn: feature.nameEn || feature.page.titleEn,
                    iconKey: feature.iconKey,
                    ...(feature.iconMediaId && { iconMediaId: feature.iconMediaId })
                  }
                : manual
            );
          }}
        />
        {!featureId && (
          <BlockIconPicker
            label={t("pricing.plans.featureIcon")}
            value={row.iconKey ?? "badge-check"}
            onChange={(key) => {
              if (isBlockIconKey(key)) update({ ...manual, iconKey: key });
            }}
          />
        )}
        <LocalizedField
          label={t("widgets.pricing.rowLabel")}
          value={{ ar: row.labelAr, en: row.labelEn }}
          onChange={(lang, next) =>
            update({ ...manual, [lang === "ar" ? "labelAr" : "labelEn"]: next })
          }
        />
        <LocalizedField
          label={t("widgets.pricing.hint")}
          value={{ ar: row.tooltipAr ?? "", en: row.tooltipEn ?? "" }}
          onChange={(lang, next) =>
            update({ ...row, [lang === "ar" ? "tooltipAr" : "tooltipEn"]: next })
          }
        />
        <label className={styles.hide}>
          <input
            type="checkbox"
            checked={!!row.hidden}
            onChange={(e) => update({ ...row, hidden: e.target.checked })}
          />
          {t("widgets.pricing.hidden")}
        </label>
      </div>
      <div className={styles.planCells}>
        {plans.map((plan) => (
          <Cell
            key={plan.id}
            popular={plan.isMostPopular}
            name={ar ? plan.nameAr : plan.nameEn}
            cell={row.cells[plan.id] ?? { kind: "missing" }}
            onChange={(next) => update({ ...row, cells: { ...row.cells, [plan.id]: next } })}
          />
        ))}
      </div>
    </div>
  );
}
