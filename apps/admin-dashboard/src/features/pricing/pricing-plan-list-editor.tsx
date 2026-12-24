"use client";

import { EditorPanel } from "../../components/editor-panel";
import { ArrowDown, ArrowUp, Plus, Trash2, ListChecks, Gauge } from "lucide-react";
import { useEffect, useState } from "react";
import { pricingListItem, type LocalizedListItem } from "../../components/admin/pricing-plan-form";
import { LocalizedField } from "../../components/localized-field";
import { SearchableSelect } from "../../components/searchable-select";
import { Button } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { FeatureMetadata } from "../../lib/types";
import { PricingFeatureArt } from "./pricing-feature-icon";
import type { ModuleImages } from "./pricing-module-icon";
import styles from "./pricing-catalog.module.css";

export function pricingFeatureChoice(
  feature: Pick<FeatureMetadata, "nameAr" | "nameEn" | "id"> &
    Partial<Pick<FeatureMetadata, "iconKey" | "iconMediaId">> & {
      page: Pick<FeatureMetadata["page"], "titleAr" | "titleEn">;
    }
) {
  return {
    id: feature.id,
    ar: feature.nameAr?.trim() || feature.page.titleAr.trim(),
    en: feature.nameEn?.trim() || feature.page.titleEn.trim(),
    ...(feature.iconKey && { iconKey: feature.iconKey }),
    ...(feature.iconMediaId && { iconMediaId: feature.iconMediaId })
  };
}

type ListProps = Readonly<{
  items: LocalizedListItem[];
  onChange: (items: LocalizedListItem[]) => void;
}>;

function FeaturePicker({ items, onChange }: ListProps) {
  const { locale, t } = useAdminI18n();
  const { api, staff } = useAuth();
  const canRead = hasPermission(staff, "features.read");
  const [features, setFeatures] = useState<ReturnType<typeof pricingFeatureChoice>[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!canRead) return;
    let current = true;
    void api
      .features()
      .then((records) => {
        if (current) setFeatures(records.map(pricingFeatureChoice));
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [api, canRead, attempt]);
  if (!canRead) return null;
  if (failed)
    return (
      <div className="row">
        <span role="status">{t("common.errors.loadFailed")}</span>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          {t("common.actions.retry")}
        </Button>
      </div>
    );
  return (
    <SearchableSelect
      hideLabel
      label={t("pricing.plans.chooseFeature")}
      disabled={!features?.length || items.length >= 50}
      options={(features ?? []).map((feature) => ({
        value: feature.id,
        label: feature[locale],
        detail: feature[locale === "ar" ? "en" : "ar"],
        disabled: items.some(
          (item) => item.ar.trim() === feature.ar && item.en.trim() === feature.en
        )
      }))}
      value=""
      onChange={(id) => {
        const feature = features?.find((item) => item.id === id);
        if (feature) onChange([...items, { ...feature, id: crypto.randomUUID() }]);
      }}
    />
  );
}

export function PricingPlanListEditor({
  items,
  kind,
  images,
  onChange
}: ListProps & { kind: "features" | "limits"; images?: ModuleImages }) {
  const { number, t } = useAdminI18n();
  const prefix = `pricing.plans.${kind}` as const;
  const features = kind === "features";
  const max = features ? 50 : 20;
  function move(index: number, offset: -1 | 1) {
    const result = [...items];
    const [entry] = result.splice(index, 1);
    if (entry) result.splice(index + offset, 0, entry);
    onChange(result);
  }
  return (
    <EditorPanel
      icon={features ? ListChecks : Gauge}
      title={`${t(`${prefix}.title`)} · ${number(items.length)}/${number(max)}`}
    >
      <p className={styles.help}>
        {t(features ? "pricing.plans.copyHint" : "pricing.plans.listDescription")}
      </p>
      <div className={styles.choices}>
        {features ? <FeaturePicker items={items} onChange={onChange} /> : null}
        <Button
          type="button"
          variant="secondary"
          disabled={items.length >= max}
          onClick={() => onChange([...items, pricingListItem()])}
        >
          <Plus size={16} aria-hidden />
          {t(features ? "pricing.plans.manual" : "pricing.plans.limits.add")}
        </Button>
      </div>
      {items.length ? (
        items.map((item, index) => {
          const label = t(`${prefix}.item`, { number: number(index + 1) });
          return (
            <div className={styles.listItem} key={item.id}>
              <LocalizedField
                kind="textarea"
                label={label}
                rows={2}
                maxLength={1000}
                value={item}
                onChange={(language, value) =>
                  onChange(
                    items.map((candidate) =>
                      candidate.id === item.id ? { ...candidate, [language]: value } : candidate
                    )
                  )
                }
              />
              <div className={styles.controls}>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={index === 0}
                  aria-label={t("pricing.plans.moveUp") + " · " + label}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp size={16} aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={index === items.length - 1}
                  aria-label={t("pricing.plans.moveDown") + " · " + label}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={16} aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  aria-label={t("common.actions.delete") + " · " + label}
                  onClick={() => onChange(items.filter((candidate) => candidate.id !== item.id))}
                >
                  <Trash2 size={16} aria-hidden />
                </Button>
              </div>
              {features && (
                <PricingFeatureArt
                  item={item}
                  images={images}
                  update={(next) =>
                    onChange(
                      items.map((candidate) => (candidate.id === item.id ? next : candidate))
                    )
                  }
                />
              )}
            </div>
          );
        })
      ) : (
        <p className={styles.help}>{t(`${prefix}.empty`)}</p>
      )}
    </EditorPanel>
  );
}
