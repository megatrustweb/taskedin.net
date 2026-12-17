"use client";

import { Check } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { PricingPlanEditor } from "../../components/admin/pricing-plan-editor";
import type { PricingPlanForm } from "../../components/admin/pricing-plan-form";
import { useCmsDestinationOptions } from "../../components/cta/use-cms-destination-options";
import { LocalizedLanguageSelect } from "../../components/localized-field";
import { Badge, Field, SelectInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { createAdminTranslator, type AdminTranslator } from "../../i18n/translator";
import { useAuth } from "../../lib/auth-context";
import type { PricingModule } from "../../lib/types";
import { localizedName } from "./pricing-table-state";
import styles from "./pricing-plan-preview.module.css";

function Price({
  form,
  yearly,
  i18n
}: Readonly<{ form: PricingPlanForm; yearly: boolean; i18n: AdminTranslator }>) {
  const { t, number } = i18n;
  const raw = yearly ? form.yearlyPrice : form.monthlyPrice;
  const before = Number(yearly ? form.yearlyPriceBeforeDiscount : form.monthlyPriceBeforeDiscount);
  const amount = Number(raw);
  const starting = form.pricingType === "STARTING_FROM";
  if (!raw || !Number.isFinite(amount) || amount < 0)
    return <strong>{t("pricing.preview.contact")}</strong>;
  const formatted = (value: number) =>
    number(value, { maximumFractionDigits: 2 }) + " " + form.currency;
  const months = yearly ? 12 : 1;
  return (
    <div className={styles.price}>
      {before > amount ? (
        <span>
          <del>{formatted(before / months)}</del>{" "}
          <Badge tone="green">
            {t("pricing.preview.saved", {
              amount: number(Math.round((100 * (before - amount)) / before))
            })}
          </Badge>
        </span>
      ) : null}
      {starting ? <span>{t("pricing.mode.STARTING_FROM")}</span> : null}
      <strong>{formatted(amount / months)}</strong>
      <span>{t("pricing.preview.priceMonthly")}</span>
      {yearly ? (
        <span>
          {t(starting ? "pricing.preview.annualFrom" : "pricing.preview.yearly")}{" "}
          {formatted(amount)}
        </span>
      ) : null}
    </div>
  );
}

export function PlanPreview({
  form,
  modules
}: Readonly<{ form: PricingPlanForm; modules: PricingModule[] }>) {
  const admin = useAdminI18n();
  const [language, setLanguage] = useState<"ar" | "en">();
  const [yearly, setYearly] = useState(false);
  const locale = language ?? admin.locale;
  const i18n = createAdminTranslator(locale);
  const { t } = i18n;
  const quote = form.pricingType === "REQUEST_QUOTE";
  const trial = quote && form.showTrialButton;
  const cta = form.ctaLabel[locale].trim() || (trial ? t("pricing.preview.trial") : "");
  const items = [
    ...modules
      .filter((item) => form.moduleIds.includes(item.id))
      .map((item) => ({ id: item.id, text: localizedName(item, locale) })),
    ...[...form.features, ...form.limits].map((item) => ({ id: item.id, text: item[locale] }))
  ].filter((item) => item.text);
  return (
    <aside className={`panel ${styles.preview}`}>
      <div className="row between">
        <h2>{admin.t("pricing.preview.title")}</h2>
        <LocalizedLanguageSelect
          label={admin.t("pricing.preview.title")}
          language={locale}
          onChange={setLanguage}
        />
      </div>
      {!quote ? (
        <Field label={admin.t("pricing.mode.title")}>
          <SelectInput
            value={yearly ? "yearly" : "monthly"}
            onChange={(event) => setYearly(event.target.value === "yearly")}
          >
            <option value="monthly">{admin.t("pricing.billing.monthly")}</option>
            <option value="yearly">{admin.t("pricing.billing.yearly")}</option>
          </SelectInput>
        </Field>
      ) : null}
      <div className={styles.card} dir={i18n.direction} lang={locale}>
        {form.isMostPopular ? <Badge tone="green">{t("pricing.plans.mostPopular")}</Badge> : null}
        <h3>{form.name[locale].trim() || t("pricing.plans.fields.name")}</h3>
        {form.description[locale] ? <p>{form.description[locale]}</p> : null}
        {quote ? (
          <div className={styles.price}>
            <strong>{form.quoteTitle[locale].trim() || t("pricing.preview.quoteTitle")}</strong>
            <span>
              {form.quoteDescription[locale].trim() || t("pricing.preview.quoteDescription")}
            </span>
          </div>
        ) : (
          <Price form={form} yearly={yearly} i18n={i18n} />
        )}
        {quote ? (
          <span className={styles.action}>
            {form.quoteButton[locale].trim() || t("pricing.preview.quoteButton")}
          </span>
        ) : null}
        {(!quote || trial) && cta ? <span className={styles.secondary}>{cta}</span> : null}
        {items.length ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <Check aria-hidden size={16} />
                {item.text}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </aside>
  );
}

export function PlanWorkspace(
  props: Omit<
    ComponentProps<typeof PricingPlanEditor>,
    "destinationData" | "destinationError" | "destinationLoading"
  >
) {
  const { api } = useAuth();
  const destination = useCmsDestinationOptions(api);
  return (
    <div className={styles.workspace}>
      <PricingPlanEditor
        {...props}
        destinationData={destination.data}
        destinationLoading={destination.isLoading}
        destinationError={destination.error}
      />
      <PlanPreview modules={props.modules} form={props.form} />
    </div>
  );
}
