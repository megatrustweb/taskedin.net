"use client";

import { SortableItemCards } from "./sortable-item-cards";
import { X } from "lucide-react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { Button } from "../ui";
import {
  createEmptySolutionSlide,
  moveSolutionItem,
  type SolutionTabEditorItem,
  type SolutionTabEditorSlide
} from "./solution-tabs-editor-state";

function newSlideId(tabId: string) {
  const suffix = globalThis.crypto?.randomUUID?.() ?? Date.now();
  return `${tabId}-slide-${suffix}`;
}

export function SolutionTabSlidesEditor({
  onChange,
  tab
}: Readonly<{
  onChange: (slides: SolutionTabEditorSlide[]) => void;
  tab: SolutionTabEditorItem;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const update = (
    index: number,
    updateSlide: (slide: SolutionTabEditorSlide) => SolutionTabEditorSlide
  ) => {
    const next = [...tab.slides];
    const current = next[index];
    if (!current) return;
    next[index] = updateSlide(current);
    onChange(next);
  };

  return (
    <SortableItemCards
      items={tab.slides}
      maximum={6}
      labels={{
        title: t("widgets.slides.title"),
        description: t("widgets.slides.description"),
        item: t("widgets.slides.item"),
        empty: t("widgets.slides.empty"),

        add: t("widgets.actions.addSlide")
      }}
      titleFor={(slide) => slide.label[locale] || slide.label.en || slide.label.ar}
      commit={onChange}
      move={moveSolutionItem}
      create={() => createEmptySolutionSlide(newSlideId(tab.id))}
    >
      {(slide, index) => (
        <div className="grid cols-2 solution-tab-slide__fields">
          <LocalizedField
            label={t("widgets.slides.accessibleLabel")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                label: { ...current.label, [language]: next }
              }))
            }
            value={slide.label}
          />
          <div className="showcase-card-editor__media-field">
            <CompositionImagePicker
              label={t("widgets.slides.image")}
              recommendedSize="1280 × 800"
              onChange={(mediaId) => update(index, (current) => ({ ...current, mediaId }))}
              value={slide.mediaId}
            />
            {slide.mediaId ? (
              <Button
                onClick={() => update(index, (current) => ({ ...current, mediaId: "" }))}
                type="button"
                variant="secondary"
              >
                <X aria-hidden size={14} /> {t("common.actions.clear")}
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </SortableItemCards>
  );
}
