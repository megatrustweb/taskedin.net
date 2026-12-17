"use client";

import type { Dispatch, SetStateAction } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PricingPlan } from "../../lib/types";
import { BidiIsolate } from "../bidi-isolate";
import { LocalizedField } from "../localized-field";
import { Field, SelectInput, TextInput } from "../ui";
import {
  blankComparisonCell,
  type CellKind,
  type ComparisonCellForm,
  type ComparisonForm
} from "./pricing-comparison-form";

export function PricingComparisonEditor({
  form,
  plans,
  setForm
}: Readonly<{
  form: ComparisonForm;
  plans: PricingPlan[];
  setForm: Dispatch<SetStateAction<ComparisonForm>>;
}>) {
  const { locale, t } = useAdminI18n();

  function updateLocalized(
    key: "label" | "groupLabel" | "tooltip",
    language: "ar" | "en",
    value: string
  ) {
    setForm((current) => ({ ...current, [key]: { ...current[key], [language]: value } }));
  }

  function updateCell(planKey: string, update: Partial<ComparisonCellForm>) {
    setForm((current) => ({
      ...current,
      cells: { ...current.cells, [planKey]: { ...current.cells[planKey]!, ...update } }
    }));
  }

  return (
    <section className="panel pricing-admin-editor">
      <LocalizedField
        label={t("pricing.comparison.fields.rowLabel")}
        onChange={(language, value) => updateLocalized("label", language, value)}
        required
        value={form.label}
      />
      <div className="grid cols-2">
        <Field
          hint={t("pricing.comparison.fields.groupKeyHint")}
          label={t("pricing.comparison.fields.groupKey")}
        >
          <TextInput
            dir="ltr"
            onChange={(event) => setForm({ ...form, groupKey: event.target.value })}
            pattern="[a-z0-9][a-z0-9_-]+"
            required
            value={form.groupKey}
          />
        </Field>
        <Field label={t("pricing.comparison.fields.groupOrder")}>
          <TextInput
            dir="ltr"
            min="0"
            onChange={(event) => setForm({ ...form, groupOrdering: event.target.value })}
            type="number"
            value={form.groupOrdering}
          />
        </Field>
      </div>
      <LocalizedField
        label={t("pricing.comparison.fields.groupLabel")}
        onChange={(language, value) => updateLocalized("groupLabel", language, value)}
        required
        value={form.groupLabel}
      />
      <LocalizedField
        kind="textarea"
        label={t("pricing.comparison.fields.rowTooltip")}
        onChange={(language, value) => updateLocalized("tooltip", language, value)}
        rows={2}
        value={form.tooltip}
      />
      <Field label={t("pricing.comparison.fields.rowOrder")}>
        <TextInput
          dir="ltr"
          min="0"
          onChange={(event) => setForm({ ...form, ordering: event.target.value })}
          type="number"
          value={form.ordering}
        />
      </Field>

      <div className="pricing-comparison-cell-editors">
        {plans.map((plan) => {
          const cell = form.cells[plan.key] ?? blankComparisonCell();
          return (
            <fieldset className="pricing-admin-fieldset" key={plan.id}>
              <legend>
                <BidiIsolate kind="authored">
                  {(locale === "ar" ? plan.nameAr || plan.nameEn : plan.nameEn || plan.nameAr) ||
                    plan.key}
                </BidiIsolate>
              </legend>
              <p className="muted">
                {t("pricing.comparison.planKey")}{" "}
                <BidiIsolate kind="technical">{plan.key}</BidiIsolate>
              </p>
              <Field label={t("pricing.comparison.fields.cellType")}>
                <SelectInput
                  onChange={(event) =>
                    updateCell(plan.key, { kind: event.target.value as CellKind })
                  }
                  value={cell.kind}
                >
                  <option value="included">{t("pricing.comparison.cell.included")}</option>
                  <option value="unavailable">{t("pricing.comparison.cell.unavailable")}</option>
                  <option value="missing">{t("pricing.comparison.cell.missing")}</option>
                  <option value="text">{t("pricing.comparison.cell.text")}</option>
                  <option value="number">{t("pricing.comparison.cell.number")}</option>
                </SelectInput>
              </Field>
              {cell.kind === "text" ? (
                <LocalizedField
                  label={t("pricing.comparison.fields.cellText")}
                  onChange={(language, value) =>
                    updateCell(plan.key, { text: { ...cell.text, [language]: value } })
                  }
                  value={cell.text}
                />
              ) : null}
              {cell.kind === "number" ? (
                <>
                  <Field label={t("pricing.comparison.fields.value")}>
                    <TextInput
                      dir="ltr"
                      inputMode="decimal"
                      min="0"
                      onChange={(event) => updateCell(plan.key, { value: event.target.value })}
                      step="0.01"
                      type="number"
                      value={cell.value}
                    />
                  </Field>
                  <LocalizedField
                    label={t("pricing.comparison.fields.numberSuffix")}
                    onChange={(language, value) =>
                      updateCell(plan.key, { suffix: { ...cell.suffix, [language]: value } })
                    }
                    value={cell.suffix}
                  />
                </>
              ) : null}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
