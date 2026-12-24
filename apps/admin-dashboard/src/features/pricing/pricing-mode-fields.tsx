"use client";

import { Coins } from "lucide-react";
import { EditorPanel } from "../../components/editor-panel";
import { pricingTypes } from "@taskedin/shared-types-validation";
import type { Dispatch, SetStateAction } from "react";
import { changePricingType, type PricingPlanForm } from "../../components/admin/pricing-plan-form";
import { LocalizedField } from "../../components/localized-field";
import { Field, SelectInput, TextInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PublicRequestType } from "../../lib/types";

import styles from "./pricing-catalog.module.css";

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
    <EditorPanel icon={Coins} title={t("pricing.mode.title")}>
      <div className={styles.pair}>
        <Field label={t("pricing.mode.type")}>
          <SelectInput
            value={form.pricingType}
            onChange={(event) => {
              const type = event.target.value as PricingPlanForm["pricingType"];
              setForm((current) => changePricingType(current, type));
            }}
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
      </div>
      <div className={styles.pair}>
        {isQuote
          ? quoteFields.map((key) => (
              <div key={key} className={key === "quoteDescription" ? styles.wide : undefined}>
                <LocalizedField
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
              </div>
            ))
          : priceFields.map(([key, label]) => (
              <Field key={key} label={t(label)}>
                <TextInput
                  dir="ltr"
                  inputMode="decimal"
                  min="0"
                  type="number"
                  step="1"
                  required={
                    form.status === "PUBLISHED" && (key === "monthlyPrice" || key === "yearlyPrice")
                  }
                  value={form[key]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                />
              </Field>
            ))}
      </div>
      <p className="muted">{t(isQuote ? "pricing.mode.hintQuote" : "pricing.mode.hintPrice")}</p>
    </EditorPanel>
  );
}
