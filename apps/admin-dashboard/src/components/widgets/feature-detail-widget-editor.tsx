"use client";

import { featureDetailItemLimit } from "@taskedin/shared-types-validation";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import { SortableItemCards } from "./sortable-item-cards";

import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { FeatureActionLabel, FeatureTourControls } from "./feature-tour-controls";
import { BlockIconPicker } from "./block-icon-picker";
import { ColorInput } from "./background/color-input";
import { LocalizedField } from "../localized-field";
import { Field, SelectInput } from "../ui";
import {
  emptyFeatureDetailItem,
  hasFlexibleItems,
  moveFeatureDetailItem,
  readFeatureDetailEditorState,
  writeFeatureDetailEditorState,
  type FeatureDetailEditorItem,
  type FeatureDetailEditorState,
  type FeatureDetailPreset
} from "./feature-detail-widget-editor-state";

type ItemGroup = "items" | "secondaryItems";

function FeatureDetailItemEditor({
  item,

  onChange,

  options,
  preset
}: Readonly<{
  item: FeatureDetailEditorItem;

  onChange: (item: FeatureDetailEditorItem) => void;

  options: ReturnType<typeof useCmsDestinationOptions>;
  preset: FeatureDetailPreset;
}>) {
  const { t, locale } = useOptionalAdminI18n();
  const trustItem = preset === "featureDetailHero" || preset === "featureDetailCta";
  const processItem = preset === "featureDetailProcess";
  const mediaItem = preset === "featureDetailMedia";
  const showIcon = !processItem && !mediaItem;

  return (
    <article className="showcase-card-editor" data-feature-detail-item={item.id}>
      {showIcon ? (
        <>
          <BlockIconPicker
            label={t("widgets.featureDetail.icon")}
            value={item.iconKey}
            onChange={(iconKey) => {
              if (isBlockIconKey(iconKey)) onChange({ ...item, iconKey });
            }}
          />
          {preset !== "featureDetailBenefits" && (
            <ColorInput
              color={item.iconColor || sectionColorPresets[trustItem ? 1 : 0]}
              label={t("widgets.benefits.color")}
              onChange={(iconColor) => onChange({ ...item, iconColor })}
              onReset={item.iconColor ? () => onChange({ ...item, iconColor: "" }) : undefined}
            />
          )}
          {preset === "featureDetailProblem" && (
            <label className="editor-checkbox">
              <input
                type="checkbox"
                checked={item.showBorderGlow}
                onChange={(event) =>
                  onChange({ ...item, showBorderGlow: event.currentTarget.checked })
                }
              />
              <span>{t("widgets.common.borderGlow")}</span>
            </label>
          )}
        </>
      ) : null}

      {trustItem ? (
        <LocalizedField
          initialLanguage={locale}
          label={t("widgets.featureDetail.label")}
          onChange={(language, next) =>
            onChange({ ...item, label: { ...item.label, [language]: next } })
          }
          value={item.label}
        />
      ) : (
        <>
          <LocalizedField
            initialLanguage={locale}
            kind="textarea"
            label={t(
              mediaItem ? "widgets.featureDetail.optionalTitle" : "widgets.featureDetail.itemTitle"
            )}
            onChange={(language, next) =>
              onChange({ ...item, title: { ...item.title, [language]: next } })
            }
            value={item.title}
          />
          <LocalizedField
            initialLanguage={locale}
            kind="formattedText"
            label={t(
              mediaItem
                ? "widgets.featureDetail.optionalDescription"
                : "widgets.featureDetail.itemDescription"
            )}
            onChange={(language, next) =>
              onChange({
                ...item,
                description: { ...item.description, [language]: next }
              })
            }
            value={item.description}
          />
        </>
      )}

      {mediaItem ? (
        <>
          <CompositionImagePicker
            allowVideo
            mediaPath={["mediaItems", item.id, "mediaId"]}
            label={t("widgets.featureDetail.media")}
            onChange={(mediaId) => onChange({ ...item, mediaId })}
            value={item.mediaId}
          />
          <CtaEditor
            error={options.error}
            id={`feature-detail-media-${item.id}`}
            isLoading={options.isLoading}
            label={t("widgets.featureDetail.action")}
            onChange={(next) =>
              onChange({
                ...item,
                actionExternalLinkKey: next.externalLinkKey,
                actionLabel: { ar: next.labelAr, en: next.labelEn },
                actionLink: next.link,
                actionPageId: next.pageId
              })
            }
            options={options.data ?? { externalLinks: [], pages: [] }}
            value={{
              externalLinkKey: item.actionExternalLinkKey,
              labelAr: item.actionLabel.ar,
              labelEn: item.actionLabel.en,
              link: item.actionLink,
              pageId: item.actionPageId
            }}
          />
          <Field label={t("widgets.featureDetail.openInNewTab")}>
            <SelectInput
              onChange={(event) =>
                onChange({ ...item, openInNewTab: event.target.value === "true" })
              }
              value={String(item.openInNewTab)}
            >
              <option value="false">{t("widgets.common.no")}</option>
              <option value="true">{t("widgets.common.yes")}</option>
            </SelectInput>
          </Field>
        </>
      ) : null}
    </article>
  );
}

export function FeatureDetailWidgetEditor({
  onChange,
  preset,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  preset: FeatureDetailPreset;
  value: WidgetEditorValue;
}>) {
  const { api } = useAuth();
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  const options = useCmsDestinationOptions(api);
  const state = readFeatureDetailEditorState(value, preset);
  const commit = (next: FeatureDetailEditorState) =>
    onChange(writeFeatureDetailEditorState(value, preset, next));
  const featurePages = (options.data?.pages ?? []).filter(
    (page) => page.purpose === "FEATURE_DETAIL"
  );

  const renderGroup = (group: ItemGroup, title: string) => {
    const items = state[group];
    const flexible = hasFlexibleItems(preset);
    return items.length ? (
      <SortableItemCards
        items={items}
        minimum={flexible ? 1 : items.length}
        maximum={flexible ? featureDetailItemLimit : items.length}
        create={
          flexible
            ? () => ({
                ...emptyFeatureDetailItem(
                  `detail-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`
                ),
                title:
                  preset === "featureDetailMedia"
                    ? { ar: "", en: "" }
                    : preset === "featureDetailProcess"
                      ? { ar: "خطوة جديدة", en: "New step" }
                      : { ar: "عنصر جديد", en: "New item" }
              })
            : undefined
        }
        labels={{
          title,
          item: t("widgets.featureDetail.item"),
          add: t("widgets.actions.addItem"),
          description: flexible
            ? t("widgets.featureDetail.count", {
                count: translator.number(items.length),
                limit: translator.number(featureDetailItemLimit)
              })
            : undefined
        }}
        titleFor={(item) => item.label?.[locale] || item.title?.[locale]}
        commit={(next) => commit({ ...state, [group]: next })}
        move={moveFeatureDetailItem}
      >
        {(item, index) => (
          <FeatureDetailItemEditor
            item={item}
            key={item.id}
            onChange={(nextItem) => {
              const next = [...items];
              next[index] = nextItem;
              commit({ ...state, [group]: next });
            }}
            options={options}
            preset={preset}
          />
        )}
      </SortableItemCards>
    ) : null;
  };

  return (
    <section className="stack feature-detail-editor" data-feature-detail-preset={preset}>
      {preset === "featureDetailHero" && (
        <FeatureTourControls value={value} options={options} onChange={onChange} />
      )}
      {preset === "featureDetailHero" && value.config.featureDetailLayout === "v3" ? (
        <small>{t("widgets.featureDetail.tourMedia")}</small>
      ) : preset === "featureDetailHero" ? (
        <CompositionImagePicker
          mediaPath={["featureDetail", "mediaId"]}
          label={t("widgets.featureDetail.heroMedia")}
          onChange={(heroMediaId) => commit({ ...state, heroMediaId })}
          value={state.heroMediaId}
        />
      ) : null}

      {preset === "featureDetailRelated" && (
        <FeatureActionLabel value={value} field="allFeaturesLabel" onChange={onChange} />
      )}
      {preset === "featureDetailRelated" ? (
        <SortableItemCards
          items={state.relatedFeaturePageIds.map((selectedId, index) => ({
            id: selectedId || "empty-slot-" + index,
            selectedId
          }))}
          minimum={4}
          labels={{
            title: t("widgets.featureDetail.related"),
            item: t("widgets.featureDetail.item")
          }}
          titleFor={({ selectedId }) => {
            const page = featurePages.find((row) => row.id === selectedId);
            return (
              (locale === "ar" ? page?.titleAr : page?.titleEn) ||
              t("widgets.featureDetail.chooseFeature")
            );
          }}
          commit={(rows) =>
            commit({ ...state, relatedFeaturePageIds: rows.map((row) => row.selectedId) })
          }
        >
          {({ selectedId }, index) => (
            <Field
              key={`related-${index + 1}`}
              label={t("widgets.featureDetail.relatedSlot", { number: index + 1 })}
            >
              <SelectInput
                data-related-feature-select={index + 1}
                onChange={(event) => {
                  const relatedFeaturePageIds = [...state.relatedFeaturePageIds];
                  relatedFeaturePageIds[index] = event.target.value;
                  commit({ ...state, relatedFeaturePageIds });
                }}
                value={selectedId}
              >
                <option value="">{t("widgets.featureDetail.chooseFeature")}</option>
                {featurePages.map((page) => (
                  <option
                    disabled={
                      page.id !== selectedId && state.relatedFeaturePageIds.includes(page.id)
                    }
                    key={page.id}
                    value={page.id}
                  >
                    {(locale === "ar" ? page.titleAr : page.titleEn) ||
                      page.titleEn ||
                      page.titleAr}
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
        </SortableItemCards>
      ) : null}

      {renderGroup("items", t("widgets.featureDetail.items"))}
      {renderGroup("secondaryItems", t("widgets.featureDetail.teamUseCases"))}
    </section>
  );
}
