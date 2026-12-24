import type {
  PricingComparisonCell,
  ComparisonRow,
  PublicPricingModule
} from "@taskedin/shared-types-validation";
import {
  legacyComparisonGroups,
  previewComparisonSettings,
  pricingComparisonBlockSchema
} from "@taskedin/shared-types-validation";
import type { BlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { HelpCircle, Minus, MoveHorizontal } from "lucide-react";

import { localizedString } from "../../lib/i18n";
import { formatLocalizedNumber } from "../../lib/localized-number";
import { selectPublicMedia } from "../../lib/public-media";
import { BlockIcon } from "../ui/block-icon";
import { ChecklistMark } from "../ui/checklist-mark";
import { CmsMedia } from "../ui/cms-media";
import { LocalizedTextWithNumbers } from "../ui/localized-number";
import { contentText } from "./home-widget-helpers";
import { PricingModuleIcon, resolvePlanModuleIcon } from "./plan-offer-content";
import { pricingModuleHref, selectedPricingPlans } from "./pricing-plan-view";
import { ComparisonActions } from "./pricing-comparison-actions";
import type { WidgetBlockProps } from "./widget-types";

const groupIcons = new Map<string, BlockIconKey>([
  ["core-work", "layers"],
  ["automation-visibility", "zap"],
  ["control-support", "shield"]
]);

// Rows are independent from modules. Only known feature labels can reuse a
// related module's artwork when their names differ. Cells always come from the CMS.
type FeatureArt = { icon: BlockIconKey; moduleIcon?: BlockIconKey };
const features = new Map<string, FeatureArt>();
for (const [en, ar, icon, moduleIcon] of [
  ["tasks and assignments", "المهام والإسناد", "list-checks", "list-checks"],
  ["task management", "إدارة المهام", "list-checks", "list-checks"],
  ["workspaces", "مساحات العمل", "boxes"],
  [
    "meeting minutes and follow-up",
    "محاضر الاجتماعات والمتابعة",
    "calendar-check",
    "calendar-check"
  ],
  ["time and workload planning", "تخطيط الوقت وأحمال العمل", "clock", "clock"],
  [
    "workflow automation and approvals",
    "أتمتة مسارات العمل والموافقات",
    "automation",
    "automation"
  ],
  ["dashboards", "لوحات المعلومات", "grid", "bar-chart-2"],
  ["scheduled reports", "التقارير المجدولة", "bar-chart-2", "bar-chart-2"],
  ["team members", "أعضاء الفريق", "users"],
  ["roles and permissions", "الأدوار والصلاحيات", "key"],
  ["audit trail", "سجل التدقيق", "terms", "privacy"],
  ["support", "الدعم", "headset", "privacy"]
] as const) {
  const art = { icon, moduleIcon };
  features.set(en, art);
  features.set(ar, art);
}

function comparisonArt({ collections, language, mediaById }: WidgetBlockProps) {
  const modules = new Map<string, PublicPricingModule | null>();
  for (const item of collections.pricing.modules) {
    const icon = resolvePlanModuleIcon(item);
    const keys = [item.nameEn.trim().toLowerCase(), item.nameAr.trim()]
      .filter(Boolean)
      .map((name) => `name:${name}`);
    if (icon) keys.push(`icon:${icon}`);
    for (const key of keys) {
      const previous = modules.get(key);
      modules.set(key, previous === undefined || previous?.id === item.id ? item : null);
    }
  }
  return (row: ComparisonRow) => {
    const en = row.labelEn.trim().toLowerCase();
    const ar = row.labelAr.trim();
    const art = features.get(en) ?? features.get(ar);
    const fallback = resolvePlanModuleIcon({ nameEn: en, nameAr: ar });
    const exactEn = modules.get(`name:${en}`);
    const exactAr = modules.get(`name:${ar}`);
    const symbol = art?.moduleIcon ?? fallback;
    // Do not pick an arbitrary image for duplicate or conflicting names.
    const conflict =
      exactEn === null || exactAr === null || (exactAr && exactEn && exactAr.id !== exactEn.id);
    const source = conflict
      ? null
      : (exactEn ?? exactAr ?? (symbol && modules.get(`icon:${symbol}`)));
    const media = selectPublicMedia(mediaById, {
      language,
      mediaId: row.iconMediaId || (row.iconKey ? undefined : source?.iconMediaId),
      required: false,
      usage: "decorative"
    });
    return media ? (
      <CmsMedia media={media} sizes="32px" />
    ) : (
      <BlockIcon
        iconKey={
          row.iconKey ||
          (source?.iconKey && resolvePlanModuleIcon(source)) ||
          art?.icon ||
          fallback ||
          "circle"
        }
        size={18}
      />
    );
  };
}

function comparisonCell(
  cell: PricingComparisonCell | undefined,
  language: WidgetBlockProps["language"],
  missingLabel: string
) {
  if (!cell || cell.kind === "missing") {
    return <span className="pricing-comparison__missing">{missingLabel}</span>;
  }
  if (cell.kind === "included") {
    return (
      <span
        aria-label={language === "ar" ? "مشمول" : "Included"}
        className="pricing-comparison__included"
        role="img"
      >
        <ChecklistMark />
      </span>
    );
  }
  if (cell.kind === "unavailable") {
    return (
      <span
        aria-label={language === "ar" ? "غير متاح" : "Unavailable"}
        className="pricing-comparison__unavailable"
        role="img"
      >
        <Minus aria-hidden size={22} />
      </span>
    );
  }
  if (cell.kind === "text") return localizedString(language, cell);
  const suffix = language === "ar" ? cell.suffixAr : cell.suffixEn;
  return (
    <LocalizedTextWithNumbers
      language={language}
      text={`${formatLocalizedNumber(cell.value, language)}${suffix ? ` ${suffix}` : ""}`}
    />
  );
}

export function PricingComparisonTable(props: Readonly<WidgetBlockProps>) {
  const { collections, language, widget } = props;
  const result = props.editorPreview
    ? previewComparisonSettings(widget.config)
    : pricingComparisonBlockSchema.safeParse(widget.config);
  if (!result.success) return null;
  const settings = result.data;
  const plans = selectedPricingPlans(collections.pricing.plans, settings.selectedPlanIds);
  const groups =
    settings.comparisonGroups ?? legacyComparisonGroups(collections.pricing.comparisonRows, plans);
  const icons = settings.showComparisonIcons !== false;
  const byId = new Map(collections.pricing.modules.map((module) => [module.id, module]));
  const orderedGroups = groups.flatMap((group) => {
    const module = group.moduleId ? byId.get(group.moduleId) : undefined;
    const rows = group.rows.filter((row) => !row.hidden);
    if (group.hidden || (group.moduleId && !module) || !rows.length) return [];
    const label = localizedString(
      language,
      module ? { ar: module.nameAr, en: module.nameEn } : { ar: group.labelAr, en: group.labelEn }
    );
    const href = module && pricingModuleHref(module, props);
    const media =
      module &&
      selectPublicMedia(props.mediaById, {
        language,
        mediaId: module.iconMediaId,
        required: false,
        usage: "decorative"
      });
    return [{ key: group.id, iconKey: group.iconKey, label, rows, module, href, media }];
  });
  const featureLabel =
    contentText(widget, "featureColumnLabel") || (language === "ar" ? "الميزة" : "Feature");
  const missingLabel =
    contentText(widget, "missingValueLabel") || (language === "ar" ? "غير متاح" : "Not available");
  const scrollHint = contentText(widget, "scrollInstruction");
  const renderIcon = comparisonArt(props);
  return plans.length && orderedGroups.length ? (
    <>
      {scrollHint ? (
        <p className="pricing-comparison__scroll-hint" id={`${widget.id}-scroll`}>
          <MoveHorizontal aria-hidden size={18} />
          {scrollHint}
        </p>
      ) : null}
      <div
        aria-describedby={scrollHint ? `${widget.id}-scroll` : undefined}
        aria-labelledby={
          contentText(widget, "title", "heading") ? `${widget.id}-heading` : undefined
        }
        className="pricing-comparison__scroller"
        role="group"
        tabIndex={0}
      >
        <table className="pricing-comparison__table">
          <thead>
            <tr>
              <th scope="col">
                <span className="pricing-comparison__label">
                  {icons && <BlockIcon iconKey="sliders" size={19} />}
                  {featureLabel}
                </span>
              </th>
              {plans.map((plan) => (
                <th data-popular={plan.isMostPopular || undefined} key={plan.key} scope="col">
                  {(language === "ar"
                    ? settings.comparisonColumns?.[plan.id]?.labelAr
                    : settings.comparisonColumns?.[plan.id]?.labelEn) ||
                    localizedString(language, { ar: plan.nameAr, en: plan.nameEn })}
                </th>
              ))}
            </tr>
          </thead>
          {orderedGroups.map((group) => (
            <tbody key={group.key} data-group={group.key}>
              <tr className="pricing-comparison__group">
                <th colSpan={plans.length + 1} scope="colgroup">
                  <span>
                    {icons &&
                      (group.module ? (
                        <PricingModuleIcon source={group.module} media={group.media} size={32} />
                      ) : (
                        <BlockIcon
                          iconKey={group.iconKey ?? groupIcons.get(group.key) ?? "layers"}
                          size={18}
                        />
                      ))}
                    {group.href ? <a href={group.href}>{group.label}</a> : group.label}
                  </span>
                </th>
              </tr>
              {group.rows.map((row) => {
                const tooltip = (language === "ar" ? row.tooltipAr : row.tooltipEn)?.trim();
                return (
                  <tr key={row.id}>
                    <th scope="row">
                      <span className="pricing-comparison__label">
                        {icons && (
                          <span aria-hidden="true" className="pricing-comparison__icon">
                            {renderIcon(row)}
                          </span>
                        )}
                        <span>
                          {localizedString(language, { ar: row.labelAr, en: row.labelEn })}
                          {tooltip ? (
                            <span className="pricing-comparison__tooltip" title={tooltip}>
                              <HelpCircle aria-hidden size={17} />
                              <span className="sr-only">{tooltip}</span>
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </th>
                    {plans.map((plan) => (
                      <td data-popular={plan.isMostPopular || undefined} key={plan.key}>
                        {comparisonCell(row.cells[plan.id], language, missingLabel)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
          {settings.showComparisonActions !== false && (
            <ComparisonActions
              context={props}
              plans={plans}
              columns={settings.comparisonColumns}
              period={settings.defaultBillingPeriod ?? "yearly"}
            />
          )}
        </table>
      </div>
    </>
  ) : null;
}
