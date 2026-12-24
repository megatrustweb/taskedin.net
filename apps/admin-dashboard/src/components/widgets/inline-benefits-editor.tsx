"use client";

import type { WidgetEditorValue } from "../../features/page-builder/section-editors/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import {
  createEmptyAboutCollectionItem,
  readAboutCollection,
  writeAboutCollection,
  type AboutCollectionItem
} from "./about-widget-editor-state";
import { BenefitSymbolPicker } from "./benefit-symbol-picker";
import { draftText } from "./item-draft-values";
import { SortableItemCards } from "./sortable-item-cards";

const schema = {
  key: "benefits",
  localizedFields: ["label"],
  sharedFields: ["iconKey", "iconColor", "iconMediaId"]
} as const;

export function InlineBenefitsEditor({
  placement,
  value,
  onChange
}: Readonly<{
  placement: "hero" | "banner";
  value: WidgetEditorValue;
  onChange: (next: WidgetEditorValue) => void;
}>) {
  const { t, locale } = useOptionalAdminI18n();
  const hero = placement === "hero";
  const items = readAboutCollection(value, { ...schema, stringField: "label" });
  const commit = (next: AboutCollectionItem[]) =>
    onChange(writeAboutCollection(value, schema, next));
  const replace = (index: number, next: AboutCollectionItem) =>
    commit(items.map((item, i) => (i === index ? next : item)));
  return (
    <SortableItemCards
      items={items}
      maximum={hero ? 3 : undefined}
      labels={{
        title: t("widgets.collection.benefits.title"),
        item: t("widgets.collection.benefits.item"),
        add: t("widgets.collection.benefits.add"),
        empty: t("widgets.benefits.empty"),
        description: hero
          ? t("widgets.collection.benefits.limit")
          : t("widgets.common.reorderBilingual")
      }}
      titleFor={(item) =>
        item.localized.label?.[locale] || item.localized.label?.en || item.localized.label?.ar
      }
      commit={commit}
      create={() =>
        createEmptyAboutCollectionItem(
          `benefit-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
          schema
        )
      }
    >
      {(item, index) => {
        const label = item.localized.label ?? { ar: "", en: "" };
        return (
          <div className="stack">
            <LocalizedField
              label={t("widgets.collection.benefits.label")}
              maxLength={240}
              value={label}
              onChange={(language, text) =>
                replace(index, {
                  ...item,
                  localized: { label: { ...label, [language]: text } }
                })
              }
            />
            {hero || value.config.showListIcons !== false ? (
              <div className="grid cols-2 showcase-card-editor__fields">
                <BenefitSymbolPicker
                  mediaPath={["benefits", item.id, "iconMediaId"]}
                  iconKey={draftText(item.shared.iconKey)}
                  iconColor={draftText(item.shared.iconColor)}
                  iconMediaId={draftText(item.shared.iconMediaId)}
                  defaultColor={placement}
                  defaultIcon={
                    hero || !value.config.listIcon || value.config.listIcon === "check"
                      ? "badge-check"
                      : draftText(value.config.listIcon)
                  }
                  onChange={(changes) => {
                    const shared = { ...item.shared };
                    for (const [key, next] of Object.entries(changes)) shared[key] = next ?? "";
                    replace(index, { ...item, shared });
                  }}
                />
              </div>
            ) : null}
          </div>
        );
      }}
    </SortableItemCards>
  );
}
