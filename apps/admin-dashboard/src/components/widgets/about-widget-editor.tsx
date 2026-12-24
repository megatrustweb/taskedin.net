"use client";

import { heroAccentDefaults } from "@taskedin/shared-types-validation/block-icons";
import { publicQuoteRatingSchema } from "@taskedin/shared-types-validation";
import { AboutSymbolFields } from "./about-symbol-fields";
import { AboutCapabilityEditor } from "./about-capability-editor";
import { homeSectionConfigs } from "../../features/page-builder/section-editors/families/home-fields";
import { SortableItemCards } from "./sortable-item-cards";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";

import { SharedEditorField } from "./collection-shared-field";
import {
  ConfiguredField,
  sectionCta
} from "../../features/page-builder/section-editors/families/base-fields";
import {
  aboutWidgetEditorConfigs,
  type AboutCollectionConfig,
  type AboutLocalizedFieldConfig,
  type AboutWidgetPreset
} from "./about-widget-editor-config";
import {
  createEmptyAboutCollectionItem,
  moveAboutCollectionItem,
  readAboutCollection,
  writeAboutCollection,
  type AboutCollectionItem
} from "./about-widget-editor-state";
import { managedTextInputHintForField } from "../../features/page-builder/section-editors/registry-core";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  localizedAboutEditorTitle,
  localizedWidgetCollectionLabel,
  localizedWidgetFieldLabel
} from "../../features/page-builder/section-editors/widget-localization";

function newItemId(preset: string, key: string) {
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`;
  return `${preset}-${key}-${suffix}`;
}

function LocalizedEditorField({
  field,
  value,
  onChange
}: Readonly<{
  field: AboutLocalizedFieldConfig;
  value: { ar: string; en: string };
  onChange: (language: "ar" | "en", next: string) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const kind = field.kind ?? "text";
  const rating = field.key === "rating";
  const ratingError = (score: string) =>
    publicQuoteRatingSchema.safeParse(score).success
      ? undefined
      : translator.t("widgets.display.invalidRating");
  return (
    <LocalizedField
      hint={
        rating
          ? translator.t("widgets.display.ratingHint")
          : managedTextInputHintForField(field.key, kind, translator)
      }
      errors={rating ? { ar: ratingError(value.ar), en: ratingError(value.en) } : undefined}
      maxLength={rating ? 8 : undefined}
      kind={kind}
      initialLanguage={translator.locale}
      label={localizedWidgetFieldLabel(field.key, field.label, translator)}
      onChange={onChange}
      rows={field.key === "title" ? 3 : 5}
      value={value}
    />
  );
}

export function WidgetCollectionEditor({
  collection,
  preset,
  value,
  onChange
}: Readonly<{
  collection: AboutCollectionConfig;
  preset: string;
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  const items = readAboutCollection(value, collection);
  const heroAccents =
    (preset === "aboutHero" || preset === "contactHero") && collection.key === "accents";
  if (
    heroAccents &&
    !Array.isArray(value.contentAr.accents) &&
    !Array.isArray(value.contentEn.accents)
  ) {
    for (const { id, iconKey } of heroAccentDefaults[preset]) {
      items.push({ id, localized: {}, shared: { iconKey } });
    }
  }
  const collectionTitle = localizedWidgetCollectionLabel(
    collection.key,
    "title",
    collection.title,
    translator
  );
  const addLabel = localizedWidgetCollectionLabel(
    collection.key,
    "add",
    collection.addLabel,
    translator
  );
  const itemLabel = localizedWidgetCollectionLabel(
    collection.key,
    "item",
    collection.itemLabel,
    translator
  );
  const commit = (next: readonly AboutCollectionItem[]) =>
    onChange(writeAboutCollection(value, collection, next));
  const update = (
    index: number,
    updateItem: (item: AboutCollectionItem) => AboutCollectionItem
  ) => {
    const next = [...items];
    const current = next[index];
    if (!current) return;
    next[index] = updateItem(current);
    commit(next);
  };

  return (
    <SortableItemCards
      items={items}
      maximum={heroAccents ? 5 : undefined}
      labels={{
        title: collectionTitle,
        description: t("widgets.common.reorderBilingual"),
        item: itemLabel,
        add: addLabel,
        empty: t("widgets.about.empty")
      }}
      commit={commit}
      move={moveAboutCollectionItem}
      create={() => {
        const item = createEmptyAboutCollectionItem(newItemId(preset, collection.key), collection);
        if (heroAccents) item.shared.iconKey = "badge-check";
        return item;
      }}
      titleFor={(item) => Object.values(item.localized).find((text) => text?.[locale])?.[locale]}
    >
      {(item, index) => (
        <div className="grid cols-2 about-collection-item-editor__fields">
          {collection.localizedFieldConfigs.map((field) => (
            <LocalizedEditorField
              field={field}
              key={field.key}
              onChange={(language, next) =>
                update(index, (current) => ({
                  ...current,
                  localized: {
                    ...current.localized,
                    [field.key]: {
                      ...current.localized[field.key],
                      [language]: next
                    }
                  }
                }))
              }
              value={item.localized[field.key] ?? { ar: "", en: "" }}
            />
          ))}
          {heroAccents || (preset === "aboutStory" && collection.key === "bullets") ? (
            <AboutSymbolFields
              accent={heroAccents}
              itemId={item.id}
              shared={item.shared}
              onChange={(patch) =>
                update(index, (current) => ({
                  ...current,
                  shared: { ...current.shared, ...patch }
                }))
              }
            />
          ) : null}
          {preset === "aboutPrinciples" ? (
            <label className="editor-checkbox">
              <input
                type="checkbox"
                checked={item.shared.showBorderGlow !== false}
                onChange={(event) => {
                  const showBorderGlow = event.currentTarget.checked;
                  update(index, (current) => ({
                    ...current,
                    shared: { ...current.shared, showBorderGlow }
                  }));
                }}
              />
              <span>{t("widgets.common.borderGlow")}</span>
            </label>
          ) : null}
          {collection.sharedFieldConfigs?.map((field) => (
            <SharedEditorField
              field={field}
              mediaPath={[collection.key, item.id, field.key]}
              key={field.key}
              recommendedSize={
                (preset === "logo_grid" || preset === "aboutBrands") && collection.key === "logos"
                  ? value.config.showLogoLabels === false ||
                    (!item.localized.label?.ar.trim() && !item.localized.label?.en.trim())
                    ? "480 × 160"
                    : "128 × 128"
                  : undefined
              }
              onChange={(next) =>
                update(index, (current) => ({
                  ...current,
                  shared: { ...current.shared, [field.key]: next }
                }))
              }
              value={item.shared[field.key]}
            />
          ))}
        </div>
      )}
    </SortableItemCards>
  );
}

export function AboutWidgetEditor({
  preset,
  blockName,
  value,
  onChange
}: Readonly<{
  preset: AboutWidgetPreset;
  blockName?: string;
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const editor = aboutWidgetEditorConfigs[preset];
  const updateLocalized = (field: string, language: "ar" | "en", next: string) => {
    const target = language === "ar" ? "contentAr" : "contentEn";
    onChange({ ...value, [target]: { ...value[target], [field]: next } });
  };

  return (
    <div className="about-widget-editor">
      <div className="about-widget-editor__intro">
        <strong>{blockName || localizedAboutEditorTitle(preset, editor.title, translator)}</strong>
      </div>
      <div className="grid cols-2">
        {editor.sectionFields.map((field) => (
          <LocalizedEditorField
            field={field}
            key={field.key}
            onChange={(language, next) => updateLocalized(field.key, language, next)}
            value={{
              ar: String(value.contentAr[field.key] ?? ""),
              en: String(value.contentEn[field.key] ?? "")
            }}
          />
        ))}
      </div>
      {editor.actions?.length ? (
        <div className="grid cols-2">
          {editor.actions.map((position) => (
            <ConfiguredField
              field={sectionCta(position, position)}
              key={position}
              value={value}
              onChange={onChange}
            />
          ))}
        </div>
      ) : null}
      {editor.configFields?.length ? (
        <section className="about-widget-editor__config">
          <strong>{t("widgets.about.shared.title")}</strong>
          <p className="muted">{t("widgets.about.shared.description")}</p>
          <div className="grid cols-2">
            {editor.configFields.map((field) => (
              <SharedEditorField
                field={field}
                mediaPath={[field.key]}
                key={field.key}
                onChange={(next) =>
                  onChange({ ...value, config: { ...value.config, [field.key]: next } })
                }
                value={value.config[field.key]}
              />
            ))}
          </div>
        </section>
      ) : null}
      {preset === "aboutBrands" ? (
        <div className="grid cols-2">
          {homeSectionConfigs.logo_grid?.fields
            .filter((field) => field.key === "showLogoLabels" || field.key === "logoGap")
            .map((field) => (
              <ConfiguredField field={field} key={field.key} value={value} onChange={onChange} />
            ))}
        </div>
      ) : null}
      {editor.collections?.map((collection) =>
        preset === "aboutCapabilities" ? (
          <AboutCapabilityEditor
            key={collection.key}
            collection={collection}
            value={value}
            onChange={onChange}
          />
        ) : (
          <WidgetCollectionEditor
            collection={collection}
            key={collection.key}
            onChange={onChange}
            preset={preset}
            value={value}
          />
        )
      )}
    </div>
  );
}
