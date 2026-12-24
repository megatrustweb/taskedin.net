"use client";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import type { JsonObject, JsonValue } from "../../lib/types";
import { CmsDestinationPicker } from "../cta/cms-destination-picker";
import type { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";

function obj(value: JsonValue | undefined): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function text(value: JsonValue | undefined, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

export function FeatureActionLabel({
  value,
  field,
  onChange
}: Readonly<{
  value: WidgetEditorValue;
  field: "tourLabel" | "allFeaturesLabel";
  onChange: (next: WidgetEditorValue) => void;
}>) {
  const { t, locale } = useOptionalAdminI18n();
  const tour = field === "tourLabel";
  return (
    <LocalizedField
      label={t(tour ? "widgets.featureDetail.tourLabel" : "widgets.featureDetail.allFeaturesLabel")}
      maxLength={120}
      initialLanguage={locale}
      value={{
        ar: text(value.contentAr[field], tour ? "شاهد الميزة عمليًا" : "استكشف كل المميزات"),
        en: text(
          value.contentEn[field],
          tour ? "See the feature in action" : "Explore all features"
        )
      }}
      onChange={(language, label) => {
        const key = language === "ar" ? "contentAr" : "contentEn";
        onChange({ ...value, [key]: { ...value[key], [field]: label } });
      }}
    />
  );
}

export function FeatureTourControls({
  value,
  options,
  onChange
}: Readonly<{
  value: WidgetEditorValue;
  options: ReturnType<typeof useCmsDestinationOptions>;
  onChange: (next: WidgetEditorValue) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const detail = obj(value.config.featureDetail);
  const target = obj(detail.tourDestination);
  const automatic = value.config.featureDetailLayout === "v1";
  const show = detail.showTour ?? automatic;
  const update = (featureDetail: JsonObject) =>
    onChange({ ...value, config: { ...value.config, featureDetail } });
  return (
    <div className="stack">
      <label className="editor-checkbox">
        <input
          type="checkbox"
          checked={detail.showBreadcrumb !== false}
          onChange={(event) => update({ ...detail, showBreadcrumb: event.currentTarget.checked })}
        />
        <span>{t("widgets.featureDetail.showBreadcrumb")}</span>
      </label>
      <label className="editor-checkbox">
        <input
          type="checkbox"
          checked={Boolean(show)}
          onChange={(event) => update({ ...detail, showTour: event.currentTarget.checked })}
        />
        <span>{t("widgets.featureDetail.showTour")}</span>
      </label>
      {show && (
        <>
          <FeatureActionLabel value={value} field="tourLabel" onChange={onChange} />
          <CmsDestinationPicker
            id="feature-tour-target"
            label={t("widgets.featureDetail.tourDestination")}
            error={options.error}
            isLoading={options.isLoading}
            options={options.data ?? { externalLinks: [], pages: [] }}
            value={{
              pageId: text(target.pageId),
              link: text(target.link),
              externalLinkKey: text(target.externalLinkKey)
            }}
            onChange={(next) => {
              const featureDetail = { ...detail };
              const destination = Object.fromEntries(
                Object.entries(next).filter(([, entry]) => entry)
              );
              if (Object.keys(destination).length) featureDetail.tourDestination = destination;
              else delete featureDetail.tourDestination;
              update(featureDetail);
            }}
          />
          <small>{t("widgets.featureDetail.tourHint")}</small>
        </>
      )}
    </div>
  );
}
