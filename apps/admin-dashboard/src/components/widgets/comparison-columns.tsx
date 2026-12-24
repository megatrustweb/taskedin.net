"use client";

import type { ComparisonColumn } from "@taskedin/shared-types-validation";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { ExternalLink, PricingPlan } from "../../lib/types";
import { ManagedExternalLinkFieldView } from "../cta/managed-external-link-field";
import { cmsExternalLinkTypes, isCmsExternalLinkType } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";
import styles from "./pricing-block.module.css";

export function ComparisonColumns({
  columns,
  plans,
  links,
  onChange
}: Readonly<{
  columns: Record<string, ComparisonColumn>;
  plans: PricingPlan[];
  links: ExternalLink[];
  onChange: (next: Record<string, ComparisonColumn>) => void;
}>) {
  const { t, locale } = useOptionalAdminI18n();
  const ar = locale === "ar";
  const destinations = links.flatMap((item) =>
    isCmsExternalLinkType(item.type) ? [{ ...item, type: item.type }] : []
  );
  return (
    <details className={styles.column}>
      <summary>{t("widgets.pricing.columns")}</summary>
      <div className={styles.matrix}>
        <p className="muted">{t("widgets.pricing.columnHint")}</p>
        <div className={styles.planCells}>
          {plans.map((plan) => {
            const settings = columns[plan.id] ?? {};
            const update = (next: ComparisonColumn) => onChange({ ...columns, [plan.id]: next });
            const { externalLinkKey, ...inherit } = settings;
            return (
              <div className={styles.cell} key={plan.id} data-popular={plan.isMostPopular}>
                <strong>{ar ? plan.nameAr : plan.nameEn}</strong>
                <LocalizedField
                  label={t("widgets.pricing.name")}
                  value={{ ar: settings.labelAr ?? "", en: settings.labelEn ?? "" }}
                  onChange={(lang, next) =>
                    update({ ...settings, [lang === "ar" ? "labelAr" : "labelEn"]: next })
                  }
                />
                <label className={styles.hide}>
                  <input
                    type="checkbox"
                    checked={settings.showAction !== false}
                    onChange={(e) => update({ ...settings, showAction: e.target.checked })}
                  />
                  {t("widgets.pricing.showAction")}
                </label>
                {settings.showAction !== false && (
                  <>
                    <LocalizedField
                      label={t("widgets.pricing.cta")}
                      value={{ ar: settings.ctaAr ?? "", en: settings.ctaEn ?? "" }}
                      onChange={(lang, next) =>
                        update({ ...settings, [lang === "ar" ? "ctaAr" : "ctaEn"]: next })
                      }
                    />
                    <ManagedExternalLinkFieldView
                      label={t("widgets.pricing.target")}
                      value={externalLinkKey ?? ""}
                      actionLabel={{ ar: settings.ctaAr ?? "", en: settings.ctaEn ?? "" }}
                      onChange={(next) =>
                        update(next ? { ...settings, externalLinkKey: next } : inherit)
                      }
                      placeholder={t("widgets.pricing.inherit")}
                      externalLinkTypes={cmsExternalLinkTypes}
                      links={destinations}
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
}
