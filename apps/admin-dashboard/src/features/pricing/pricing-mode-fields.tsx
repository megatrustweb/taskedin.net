"use client";

import { pricingTypes } from "@taskedin/shared-types-validation";
import type { Dispatch, SetStateAction } from "react";
import type { PricingPlanForm } from "../../components/admin/pricing-plan-form";
import { LocalizedField } from "../../components/localized-field";
import { Field, SelectInput, TextInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PublicRequestType } from "../../lib/types";

const priceFields = [
  ["monthlyPrice", "pricing.plans.fields.monthlyPrice"],
  ["monthlyPriceBeforeDiscount", "pricing.plans.fields.monthlyBeforeDiscount"],
  ["yearlyPrice", "pricing.plans.fields.yearlyPrice"],
  ["yearlyPriceBeforeDiscount", "pricing.plans.fields.yearlyBeforeDiscount"]
] as const;
const quoteFields = ["quoteTitle", "quoteButton", "quoteDescription"] as const;

export function PricingModeFields({
  form,
  setForm,
  requestTypes
}: Readonly<{
  form: PricingPlanForm;
  setForm: Dispatch<SetStateAction<PricingPlanForm>>;
  requestTypes: PublicRequestType[];
}>) {
  const { t, locale } = useAdminI18n();
  const isQuote = form.pricingType === "REQUEST_QUOTE";
  return (
    <fieldset className="pricing-admin-fieldset">
      <legend>{t("pricing.mode.title")}</legend>
      <div className="grid cols-2">
        <Field label={t("pricing.mode.type")}>
          <SelectInput
            value={form.pricingType}
            onChange={(event) =>
              setForm({
                ...form,
                pricingType: event.target.value as PricingPlanForm["pricingType"]
              })
            }
          >
            {pricingTypes.map((type) => (
              <option key={type} value={type}>
                {t(`pricing.mode.${type}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {isQuote ? (
          <Field label={t("pricing.mode.requestType")}>
            <SelectInput
              value={form.quoteRequestTypeId}
              onChange={(event) => setForm({ ...form, quoteRequestTypeId: event.target.value })}
            >
              <option value="">{t("pricing.mode.defaultRequest")}</option>
              {form.quoteRequestTypeId &&
              !requestTypes.some((type) => type.id === form.quoteRequestTypeId) ? (
                <option disabled value={form.quoteRequestTypeId}>
                  {t("pricing.mode.unavailable")}
                </option>
              ) : null}
              {requestTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {locale === "ar" ? type.labelAr : type.labelEn}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : (
          <Field
            label={t("pricing.plans.fields.currency")}
            hint={t("pricing.plans.fields.currencyHint")}
          >
            <TextInput
              dir="ltr"
              maxLength={3}
              required={form.status === "PUBLISHED"}
              value={form.currency}
              onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })}
            />
          </Field>
        )}
        {isQuote
          ? quoteFields.map((key) => (
              <LocalizedField
                key={key}
                maxLength={1000}
                label={t(`pricing.mode.${key}`)}
                kind={key === "quoteDescription" ? "formattedText" : "text"}
                value={form[key]}
                onChange={(language, value) =>
                  setForm((current) => ({
                    ...current,
                    [key]: { ...current[key], [language]: value }
                  }))
                }
              />
            ))
          : priceFields.map(([key, label]) => (
              <Field key={key} label={t(label)}>
                <TextInput
                  dir="ltr"
                  inputMode="decimal"
                  min="0"
                  type="number"
                  step="0.000001"
                  required={
                    form.status === "PUBLISHED" && (key === "monthlyPrice" || key === "yearlyPrice")
                  }
                  value={form[key]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                />
              </Field>
            ))}
      </div>
      {isQuote ? (
        <label className="pricing-admin-checkbox">
          <input
            type="checkbox"
            checked={form.showTrialButton}
            onChange={(event) => setForm({ ...form, showTrialButton: event.target.checked })}
          />
          {t("pricing.mode.showTrial")}
        </label>
      ) : null}
      <p className="muted">{t(isQuote ? "pricing.mode.hintQuote" : "pricing.mode.hintPrice")}</p>
    </fieldset>
  );
}
