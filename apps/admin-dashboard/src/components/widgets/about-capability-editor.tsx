"use client";

import { capabilityColors } from "@taskedin/shared-types-validation/section-background";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import type { AboutCollectionConfig } from "./about-widget-editor-config";
import {
  createEmptyAboutCollectionItem,
  moveAboutCollectionItem,
  readAboutCollection,
  writeAboutCollection,
  type AboutCollectionItem
} from "./about-widget-editor-state";
import { ColorInput } from "./background/background-inputs";
import { SharedEditorField } from "./collection-shared-field";
import {
  changeCardSource,
  FeatureReferenceSelect,
  useFeatureReferenceOptions
} from "./feature-reference-select";
import { colorTone, toneColor } from "./home-tone-presets";
import { SortableItemCards } from "./sortable-item-cards";
import { LocalizedField } from "../localized-field";
import { localizedWidgetFieldLabel } from "../../features/page-builder/section-editors/widget-localization";

function asReference(item: AboutCollectionItem) {
  return {
    id: item.id,
    tone: String(item.shared.tone || ""),
    featurePageId: String(item.shared.featurePageId || ""),
    featureCategoryId: String(item.shared.featureCategoryId || "")
  };
}

export function AboutCapabilityEditor({
  collection,
  value,
  onChange
}: Readonly<{
  collection: AboutCollectionConfig;
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  const source = useFeatureReferenceOptions();
  const destinations = useCmsDestinationOptions(useAuth().api);
  const items = readAboutCollection(value, collection);
  const references = items.map(asReference);
  const commit = (next: readonly AboutCollectionItem[]) =>
    onChange(writeAboutCollection(value, collection, next));
  const update = (index: number, next: AboutCollectionItem) =>
    commit(items.map((card, i) => (i === index ? next : card)));
  return (
    <SortableItemCards
      items={items}
      labels={{
        title: t("widgets.collection.cards_grid.title"),
        add: t("widgets.collection.cards_grid.add"),
        item: t("widgets.collection.cards_grid.item"),
        empty: t("widgets.about.empty"),
        description: t("widgets.common.reorderBilingual")
      }}
      commit={commit}
      move={moveAboutCollectionItem}
      create={() =>
        createEmptyAboutCollectionItem(`capability-${globalThis.crypto.randomUUID()}`, collection)
      }
      titleFor={(item) => source.titleFor(asReference(item)) || item.localized.title?.[locale]}
    >
      {(item, index) => {
        const ref = asReference(item);
        const manual = !ref.featurePageId && !ref.featureCategoryId;
        return (
          <div className="grid cols-2 about-collection-item-editor__fields">
            <FeatureReferenceSelect
              source={source}
              cards={references}
              index={index}
              onChange={(key) => {
                const next = changeCardSource(ref, key, () =>
                  asReference(createEmptyAboutCollectionItem(item.id, collection))
                );
                update(index, {
                  ...item,
                  shared: {
                    ...item.shared,
                    featurePageId: next.featurePageId,
                    featureCategoryId: next.featureCategoryId
                  }
                });
              }}
            />
            <ColorInput
              label={t("widgets.feature.colorTone")}
              presets={Object.values(capabilityColors)}
              color={toneColor(capabilityColors, ref.tone)}
              onChange={(hex) =>
                update(index, {
                  ...item,
                  shared: { ...item.shared, tone: colorTone(capabilityColors, hex) }
                })
              }
            />
            {manual ? (
              <>
                {collection.localizedFieldConfigs
                  .filter((field) => field.key !== "ctaLabel")
                  .map((field) => (
                    <LocalizedField
                      key={field.key}
                      kind={field.kind}
                      initialLanguage={locale}
                      label={localizedWidgetFieldLabel(field.key, field.label, translator)}
                      value={item.localized[field.key] ?? { ar: "", en: "" }}
                      onChange={(language, next) =>
                        update(index, {
                          ...item,
                          localized: {
                            ...item.localized,
                            [field.key]: { ...item.localized[field.key], [language]: next }
                          }
                        })
                      }
                    />
                  ))}
                <CtaEditor
                  id={`about-capability-${item.id}`}
                  error={destinations.error}
                  isLoading={destinations.isLoading}
                  options={destinations.data ?? { externalLinks: [], pages: [] }}
                  label={t("widgets.showcase.action")}
                  value={{
                    externalLinkKey: String(item.shared.externalLinkKey || ""),
                    labelAr: item.localized.ctaLabel?.ar ?? "",
                    labelEn: item.localized.ctaLabel?.en ?? "",
                    link: String(item.shared.link || ""),
                    pageId: String(item.shared.ctaPageId || "")
                  }}
                  onChange={(next) =>
                    update(index, {
                      ...item,
                      localized: {
                        ...item.localized,
                        ctaLabel: { ar: next.labelAr, en: next.labelEn }
                      },
                      shared: {
                        ...item.shared,
                        ctaPageId: next.pageId,
                        externalLinkKey: next.externalLinkKey,
                        link: next.link
                      }
                    })
                  }
                />
              </>
            ) : null}
            {collection.sharedFieldConfigs?.map((field) =>
              manual || (ref.featureCategoryId && field.key === "mediaId") ? (
                <SharedEditorField
                  key={field.key}
                  field={field}
                  mediaPath={[collection.key, item.id, field.key]}
                  value={item.shared[field.key]}
                  recommendedSize={field.key === "iconMediaId" ? "96 × 96" : "640 × 320"}
                  onChange={(next) =>
                    update(index, { ...item, shared: { ...item.shared, [field.key]: next } })
                  }
                />
              ) : null
            )}
          </div>
        );
      }}
    </SortableItemCards>
  );
}
