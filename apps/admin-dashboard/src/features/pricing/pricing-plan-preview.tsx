"use client";

import { PricingFeatureIcon } from "./pricing-feature-icon";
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
import { PricingModuleIcon, useModuleImages, type ModuleImages } from "./pricing-module-icon";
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
  modules,
  images
}: Readonly<{ form: PricingPlanForm; modules: PricingModule[]; images?: ModuleImages }>) {
  const admin = useAdminI18n();
  const [language, setLanguage] = useState<"ar" | "en">();
  const [yearly, setYearly] = useState(false);
  const locale = language ?? admin.locale;
  const i18n = createAdminTranslator(locale);
  const { t } = i18n;
  const quote = form.pricingType === "REQUEST_QUOTE";
  const label = form.ctaLabel[locale].trim();
  const primary = quote
    ? form.quoteButton[locale].trim() || t("pricing.preview.quoteButton")
    : label;
  const showTrial =
    form.showTrialButton &&
    (quote
      ? Boolean(form.ctaExternalLinkKey)
      : Boolean(form.trialExternalLinkKey) &&
        (!primary || form.ctaContactPage || form.ctaExternalLinkKey !== form.trialExternalLinkKey));
  const trialLabel = (quote ? label : form.trialLabel[locale].trim()) || t("pricing.preview.trial");
  const selected = modules.filter((item) => form.moduleIds.includes(item.id));
  const items = form.features.filter((item) => item[locale].trim());
  const limits = form.limits.filter((item) => item[locale].trim());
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
      <div
        className={styles.card}
        dir={i18n.direction}
        lang={locale}
        data-featured={form.isMostPopular}
      >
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
        {items.length ? (
          <section className={styles.list}>
            <h4>{t("pricing.plans.features.title")}</h4>
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <PricingFeatureIcon item={item} images={images} />
                  {item[locale]}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {limits.length > 0 && (
          <section className={styles.list}>
            <h4>{t("pricing.plans.limits.title")}</h4>
            <ul>
              {limits.map((item) => (
                <li key={item.id}>{item[locale]}</li>
              ))}
            </ul>
          </section>
        )}
        {selected.length ? (
          <section className={styles.modules}>
            <h4>{t("pricing.plans.section.modules")}</h4>
            <ul>
              {selected.map((item) => (
                <li
                  key={item.id}
                  title={localizedName(item, locale)}
                  aria-label={localizedName(item, locale)}
                >
                  <PricingModuleIcon item={item} images={images} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {primary || showTrial ? (
          <div className={styles.footer}>
            {primary ? <span className={styles.action}>{primary}</span> : null}
            {showTrial ? <span className={styles.secondary}>{trialLabel}</span> : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}

export function PlanWorkspace(
  props: Omit<
    ComponentProps<typeof PricingPlanEditor>,
    "destinationData" | "destinationError" | "destinationLoading" | "images"
  >
) {
  const { api } = useAuth();
  const destination = useCmsDestinationOptions(api);
  const images = useModuleImages(props.modules, props.form.features);
  return (
    <div className={styles.workspace}>
      <PricingPlanEditor
        {...props}
        images={images}
        destinationData={destination.data}
        destinationLoading={destination.isLoading}
        destinationError={destination.error}
      />
      <PlanPreview images={images} modules={props.modules} form={props.form} />
    </div>
  );
}
