"use client";

import { SortableItemCards } from "./sortable-item-cards";
import { useEffect, useState } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import type { PricingPlan } from "../../lib/types";
import { Field, LocalizedAdminMessage, SelectInput, TextInput } from "../ui";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  normalizeSelectedPricingPlanIds,
  toggleSelectedPricingPlan
} from "./pricing-teaser-settings-state";

function rawSelectedIds(value: WidgetEditorValue) {
  return Array.isArray(value.config.selectedPlanIds) ? value.config.selectedPlanIds : [];
}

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
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const { api } = useAuth();
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .pricingPlans()
      .then((records) => {
        if (!active) return;
        setPlans([...records].sort((left, right) => left.ordering - right.ordering));
        setIsLoading(false);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        void loadError;
        setError(t("widgets.pricing.error"));
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, t]);

  const planName = (plan: PricingPlan) =>
    locale === "ar" ? plan.nameAr || plan.nameEn : plan.nameEn || plan.nameAr;

  const selectedIds = normalizeSelectedPricingPlanIds(rawSelectedIds(value), plans);
  const selectedPlans = selectedIds.flatMap((id) => {
    const plan = plans.find((candidate) => candidate.id === id);
    return plan ? [plan] : [];
  });
  const selectablePlans = plans.filter(
    (plan) => plan.status === "PUBLISHED" && !selectedIds.includes(plan.id)
  );
  const commit = (nextIds: readonly string[]) =>
    onChange({
      ...value,
      config: { ...value.config, selectedPlanIds: [...nextIds].slice(0, 3) }
    });

  return (
    <section aria-label={t("widgets.pricing.title")} className="stack panel">
      <div>
        <strong>{t("widgets.pricing.title")}</strong>
        <p className="muted">{t("widgets.pricing.description")}</p>
      </div>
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
      <Field hint={t("widgets.pricing.displayHint")} label={t("widgets.pricing.displayMode")}>
        <SelectInput
          onChange={(event) =>
            onChange({
              ...value,
              config: { ...value.config, pricingDisplayMode: event.target.value }
            })
          }
          value={
            value.config.pricingDisplayMode === "seasonalOffer" ? "seasonalOffer" : "annualSavings"
          }
        >
          <option value="annualSavings">{t("widgets.pricing.annualSavings")}</option>
          <option value="seasonalOffer">{t("widgets.pricing.seasonalOffer")}</option>
        </SelectInput>
      </Field>
      {value.config.pricingDisplayMode === "seasonalOffer" ? (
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
      {isLoading ? <p className="muted">{t("widgets.pricing.loading")}</p> : null}
      {error ? (
        <p className="notice">
          <LocalizedAdminMessage message={error} />
        </p>
      ) : null}
      {selectedPlans.length ? (
        <SortableItemCards
          items={selectedPlans.map(({ id }) => ({ id }))}
          labels={{ title: t("widgets.pricing.selectedAria"), item: t("common.cards.plan") }}
          titleFor={(_, index) => planName(selectedPlans[index]!)}
          commit={(next) => commit(next.map((i) => i.id))}
        >
          {(_, index) => <bdi dir="ltr">{selectedPlans[index]?.key}</bdi>}
        </SortableItemCards>
      ) : !isLoading ? (
        <p className="muted">{t("widgets.pricing.empty")}</p>
      ) : null}
      {selectablePlans.length > 0 && selectedIds.length < 3 ? (
        <Field label={t("widgets.pricing.add")}>
          <SelectInput
            aria-label={t("widgets.pricing.addAria")}
            onChange={(event) => {
              if (!event.target.value) return;
              commit(toggleSelectedPricingPlan(selectedIds, event.target.value));
              event.target.value = "";
            }}
            value=""
          >
            <option value="">{t("widgets.pricing.selectPlaceholder")}</option>
            {selectablePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {planName(plan)} ({plan.key})
              </option>
            ))}
          </SelectInput>
        </Field>
      ) : null}
      {selectedIds.length >= 3 ? <p className="muted">{t("widgets.pricing.maximum")}</p> : null}
      {!isLoading && selectablePlans.length === 0 && selectedIds.length === 0 ? (
        <p className="muted">{t("widgets.pricing.noPlans")}</p>
      ) : null}
    </section>
  );
}
