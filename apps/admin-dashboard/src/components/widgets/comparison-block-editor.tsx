"use client";

import { useEffect, useState } from "react";
import {
  legacyComparisonGroups,
  type ComparisonGroup,
  type ComparisonColumn,
  type ComparisonRow
} from "@taskedin/shared-types-validation";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { ExternalLink, FeatureMetadata, PricingModule, PricingPlan } from "../../lib/types";
import { LocalizedField } from "../localized-field";
import { Button } from "../ui";
import { SearchableSelect } from "../searchable-select";
import { BlockIconPicker } from "./block-icon-picker";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { ComparisonColumns } from "./comparison-columns";
import { ComparisonRowFields } from "./comparison-row-fields";
import {
  PricingPlanSelection,
  PricingVisibility,
  visiblePricingPlans,
  type PricingEditorProps
} from "./pricing-block-controls";
import { SortableItemCards } from "./sortable-item-cards";
import styles from "./pricing-block.module.css";

interface ComparisonSources {
  plans: PricingPlan[];
  modules: PricingModule[];
  links: ExternalLink[];
  features: FeatureMetadata[];
  groups: ComparisonGroup[];
}

function newItem() {
  return {
    id: "item-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2),
    labelAr: "",
    labelEn: ""
  };
}

export function ComparisonBlockEditor({ value, onChange }: PricingEditorProps) {
  const { api, staff } = useAuth();
  const { locale, t } = useOptionalAdminI18n();
  const [data, setData] = useState<ComparisonSources>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const read = hasPermission(staff, "pricing.read");
  const readFeatures = hasPermission(staff, "features.read");
  const readLinks = hasPermission(staff, "external_links.read");
  const custom = Array.isArray(value.config.comparisonGroups);
  const [loadLegacy] = useState(!custom);

  useEffect(() => {
    if (!read) return;
    let active = true;
    void Promise.all([
      api.pricingPlans(),
      api.pricingModules(),
      loadLegacy ? api.pricingComparisonRows() : [],
      readFeatures ? api.features() : [],
      readLinks ? api.externalLinks() : []
    ])
      .then(([plans, modules, rows, features, links]) => {
        if (active)
          setData({
            plans: [...plans].sort((a, b) => a.ordering - b.ordering),
            modules,
            groups: legacyComparisonGroups(rows, plans),
            features,
            links: links.filter((link) => link.status === "ACTIVE")
          });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [api, attempt, loadLegacy, read, readFeatures, readLinks]);

  if (!read) return <p className="notice">{t("widgets.pricing.permission")}</p>;
  if (failed)
    return (
      <div role="alert" className="notice">
        {t("widgets.pricing.error")}
        <Button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          {t("common.actions.retry")}
        </Button>
      </div>
    );
  if (!data) return <p role="status">{t("widgets.pricing.loading")}</p>;
  const plans = visiblePricingPlans(value, data.plans);
  const groups = custom ? (value.config.comparisonGroups as ComparisonGroup[]) : data.groups;
  const columns = (value.config.comparisonColumns ?? {}) as Record<string, ComparisonColumn>;
  const commit = (comparisonGroups: ComparisonGroup[]) =>
    onChange({ ...value, config: { ...value.config, comparisonGroups } });
  const rowCount = groups.reduce((sum, group) => sum + group.rows.length, 0);
  const ar = locale === "ar";
  const name = (item: { nameAr: string; nameEn: string }) => (ar ? item.nameAr : item.nameEn);
  const title = (item: { labelAr: string; labelEn: string }) => (ar ? item.labelAr : item.labelEn);
  return (
    <section className="panel stack" aria-label={t("widgets.pricing.matrix")}>
      <strong>{t("widgets.pricing.matrix")}</strong>
      <PricingPlanSelection value={value} onChange={onChange} plans={data.plans} />
      <PricingVisibility
        value={value}
        onChange={onChange}
        fields={["showComparisonIcons", "showComparisonActions"]}
      />
      <ComparisonColumns
        columns={columns}
        links={data.links}
        plans={plans}
        onChange={(comparisonColumns) =>
          onChange({ ...value, config: { ...value.config, comparisonColumns } })
        }
      />
      {!custom && groups.length > 0 && <p className="muted">{t("widgets.pricing.legacy")}</p>}
      <SortableItemCards<ComparisonGroup>
        items={groups}
        maximum={500}
        labels={{
          title: t("widgets.pricing.groups"),
          item: t("widgets.pricing.group"),
          description: t("widgets.pricing.matrixHelp"),
          add: t("widgets.pricing.newGroup"),
          empty: t("widgets.pricing.noGroups")
        }}
        titleFor={(group) => {
          const module = data.modules.find((item) => item.id === group.moduleId);
          return module ? name(module) : title(group);
        }}
        create={() => ({ ...newItem(), rows: [] })}
        commit={commit}
      >
        {(group, index) => {
          const update = (next: ComparisonGroup) =>
            commit(groups.map((item, i) => (i === index ? next : item)));
          const { moduleId, ...manual } = group;
          const deleted = !!moduleId && !data.modules.some((item) => item.id === moduleId);
          return (
            <div className={styles.matrix}>
              <div className={styles.contents}>
                <SearchableSelect
                  label={t("widgets.pricing.module")}
                  value={moduleId ?? ""}
                  options={[
                    { value: "", label: t("widgets.pricing.manual") },
                    ...(deleted && moduleId
                      ? [{ value: moduleId, label: t("widgets.pricing.deleted"), disabled: true }]
                      : []),
                    ...data.modules.map((item) => ({
                      value: item.id,
                      label: name(item),
                      keywords: ar ? item.nameEn : item.nameAr
                    }))
                  ]}
                  onChange={(id) => {
                    const module = data.modules.find((item) => item.id === id);
                    update(
                      module
                        ? {
                            ...group,
                            moduleId: module.id,
                            labelAr: module.nameAr,
                            labelEn: module.nameEn
                          }
                        : manual
                    );
                  }}
                />
                {!moduleId && (
                  <BlockIconPicker
                    label={t("pricing.modules.icon")}
                    value={group.iconKey ?? "layers"}
                    onChange={(key) => {
                      if (isBlockIconKey(key)) update({ ...group, iconKey: key });
                    }}
                  />
                )}
                {!moduleId && (
                  <LocalizedField
                    label={t("widgets.pricing.name")}
                    value={{ ar: group.labelAr, en: group.labelEn }}
                    onChange={(lang, next) =>
                      update({ ...group, [lang === "ar" ? "labelAr" : "labelEn"]: next })
                    }
                  />
                )}
                <label className={styles.hide}>
                  <input
                    type="checkbox"
                    checked={!!group.hidden}
                    onChange={(event) => update({ ...group, hidden: event.target.checked })}
                  />
                  {t("widgets.pricing.hidden")}
                </label>
              </div>
              <SortableItemCards<ComparisonRow>
                items={group.rows}
                maximum={500 - rowCount + group.rows.length}
                labels={{
                  title: t("widgets.pricing.rows"),
                  item: t("widgets.pricing.feature"),
                  add: t("widgets.pricing.newRow"),
                  empty: t("widgets.pricing.noRows")
                }}
                titleFor={title}
                create={() => ({ ...newItem(), iconKey: "badge-check", cells: {} })}
                commit={(rows) => update({ ...group, rows })}
              >
                {(row, pos) => (
                  <ComparisonRowFields
                    row={row}
                    features={data.features}
                    plans={plans}
                    update={(next) =>
                      update({
                        ...group,
                        rows: group.rows.map((item, i) => (i === pos ? next : item))
                      })
                    }
                  />
                )}
              </SortableItemCards>
            </div>
          );
        }}
      </SortableItemCards>
    </section>
  );
}
