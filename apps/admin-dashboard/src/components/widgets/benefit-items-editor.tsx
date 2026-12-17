"use client";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";

import { BlockIconPicker } from "./block-icon-picker";
import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { SortableItemCards } from "./sortable-item-cards";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";

import {
  createEmptyBenefitItem,
  moveBenefitItem,
  readBenefitItems,
  writeBenefitItems,
  type BenefitEditorItem
} from "./benefit-items-editor-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

const maximumBenefits = 8;

function nextBenefitId() {
  return `benefit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function BenefitItemsEditor({
  onChange,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const { t } = useOptionalAdminI18n();
  const { api } = useAuth();
  const destinationOptions = useCmsDestinationOptions(api);
  const items = readBenefitItems(value);
  const commit = (next: readonly BenefitEditorItem[]) => onChange(writeBenefitItems(value, next));
  const update = (index: number, updateItem: (item: BenefitEditorItem) => BenefitEditorItem) => {
    const next = [...items];
    const current = next[index];
    if (!current) return;
    next[index] = updateItem(current);
    commit(next);
  };

  return (
    <SortableItemCards
      kind="benefits"
      items={items}
      maximum={maximumBenefits}
      commit={commit}
      create={() => createEmptyBenefitItem(nextBenefitId())}
      move={moveBenefitItem}
    >
      {(item, index) => (
        <div className="grid cols-2 showcase-card-editor__fields">
          <LocalizedField
            label={t("widgets.benefits.titleField")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                title: { ...current.title, [language]: next }
              }))
            }
            value={item.title}
          />
          <LocalizedField
            kind="formattedText"
            label={t("widgets.benefits.descriptionField")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                description: { ...current.description, [language]: next }
              }))
            }
            value={item.description}
          />
          <CompositionImagePicker
            label={t("common.benefitMedia")}
            recommendedSize="96 × 96"
            value={item.iconMediaId ?? ""}
            onChange={(iconMediaId) => update(index, (current) => ({ ...current, iconMediaId }))}
          />
          <BlockIconPicker
            label={t("widgets.benefits.icon")}
            value={item.iconKey ?? "badge-check"}
            onChange={(iconKey) => {
              if (isBlockIconKey(iconKey)) update(index, (current) => ({ ...current, iconKey }));
            }}
            onReset={() => update(index, (current) => ({ ...current, iconKey: undefined }))}
          />
          <CtaEditor
            error={destinationOptions.error}
            id={`benefit-${item.id}`}
            isLoading={destinationOptions.isLoading}
            label={t("widgets.benefits.action")}
            onChange={(next) =>
              update(index, (current) => {
                const destinationEdited =
                  current.destinationEdited ||
                  next.pageId !== current.ctaPageId ||
                  next.link !== current.link ||
                  next.externalLinkKey !== current.externalLinkKey;
                return {
                  ...current,
                  ctaLabel: { ar: next.labelAr, en: next.labelEn },
                  ctaPageId: next.pageId,
                  destinationEdited,
                  externalLinkKey: next.externalLinkKey,
                  link: next.link
                };
              })
            }
            options={destinationOptions.data ?? { externalLinks: [], pages: [] }}
            value={{
              externalLinkKey: item.externalLinkKey,
              labelAr: item.ctaLabel.ar,
              labelEn: item.ctaLabel.en,
              link: item.link,
              pageId: item.ctaPageId
            }}
          />
        </div>
      )}
    </SortableItemCards>
  );
}
