"use client";

import { useEffect, useState } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { PricingPlan } from "../../lib/types";
import { Button, Field, SelectInput, TextInput } from "../ui";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { PricingPlanSelection, PricingVisibility } from "./pricing-block-controls";

function localDateTimeValue(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "";
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? "" : timestamp.toISOString().slice(0, 16);
}

function utcTimestamp(value: string) {
  return value ? `${value}:00.000Z` : "";
}

export function PricingTeaserSettingsEditor({
  onChange,
  modular = false,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  modular?: boolean;
  value: WidgetEditorValue;
}>) {
  const { t } = useOptionalAdminI18n();
  const { api, staff } = useAuth();
  const canRead = hasPermission(staff, "pricing.read");
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    void api
      .pricingPlans()
      .then((records) => {
        if (!active) return;
        setPlans([...records].sort((left, right) => left.ordering - right.ordering));
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, attempt]);

  return (
    <section aria-label={t("widgets.pricing.title")} className="stack panel">
      {!canRead && <p className="notice">{t("widgets.pricing.permission")}</p>}
      {canRead && isLoading && (
        <p role="status" className="muted">
          {t("widgets.pricing.loading")}
        </p>
      )}
      {canRead && error && (
        <div role="alert" className="notice">
          {t("widgets.pricing.error")}
          <Button
            type="button"
            onClick={() => {
              setError(false);
              setIsLoading(true);
              setAttempt((n) => n + 1);
            }}
          >
            {t("common.actions.retry")}
          </Button>
        </div>
      )}
      {canRead && !isLoading && !error && (
        <PricingPlanSelection value={value} onChange={onChange} plans={plans} />
      )}
      <strong>{t("widgets.pricing.card")}</strong>
      <PricingVisibility
        value={value}
        onChange={onChange}
        fields={["showFeatures", "showModules", "showLimits"]}
      />
      {!modular && (
        <Field label={t("widgets.pricing.billingPeriod")}>
          <SelectInput
            onChange={(event) =>
              onChange({
                ...value,
                config: { ...value.config, defaultBillingPeriod: event.target.value }
              })
            }
            value={value.config.defaultBillingPeriod === "yearly" ? "yearly" : "monthly"}
          >
            <option value="monthly">{t("widgets.pricing.monthly")}</option>
            <option value="yearly">{t("widgets.pricing.yearly")}</option>
          </SelectInput>
        </Field>
      )}
      {!modular && (
        <Field hint={t("widgets.pricing.displayHint")} label={t("widgets.pricing.displayMode")}>
          <SelectInput
            onChange={(event) =>
              onChange({
                ...value,
                config: { ...value.config, pricingDisplayMode: event.target.value }
              })
            }
            value={
              value.config.pricingDisplayMode === "seasonalOffer"
                ? "seasonalOffer"
                : "annualSavings"
            }
          >
            <option value="annualSavings">{t("widgets.pricing.annualSavings")}</option>
            <option value="seasonalOffer">{t("widgets.pricing.seasonalOffer")}</option>
          </SelectInput>
        </Field>
      )}
      {!modular && value.config.pricingDisplayMode === "seasonalOffer" ? (
        <div className="grid cols-2">
          <Field
            hint={t("widgets.pricing.offerStartsHint")}
            label={t("widgets.pricing.offerStarts")}
          >
            <TextInput
              onChange={(event) =>
                onChange({
                  ...value,
                  config: {
                    ...value.config,
                    offerStartsAt: utcTimestamp(event.currentTarget.value)
                  }
                })
              }
              type="datetime-local"
              value={localDateTimeValue(value.config.offerStartsAt)}
            />
          </Field>
          <Field hint={t("widgets.pricing.offerEndsHint")} label={t("widgets.pricing.offerEnds")}>
            <TextInput
              onChange={(event) =>
                onChange({
                  ...value,
                  config: {
                    ...value.config,
                    offerEndsAt: utcTimestamp(event.currentTarget.value)
                  }
                })
              }
              type="datetime-local"
              value={localDateTimeValue(value.config.offerEndsAt)}
            />
          </Field>
        </div>
      ) : null}
    </section>
  );
}
