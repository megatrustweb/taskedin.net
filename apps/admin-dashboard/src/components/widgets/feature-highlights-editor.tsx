"use client";

import { SortableItemCards } from "./sortable-item-cards";
import { featureHighlightColors } from "@taskedin/shared-types-validation/section-background";
import { ColorInput } from "./background/background-inputs";
import { colorTone, toneColor } from "./home-tone-presets";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import {
  FeatureReferenceSelect,
  useFeatureReferenceOptions,
  changeCardSource
} from "./feature-reference-select";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";
import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { Field, SelectInput } from "../ui";
import { managedTextInputHintForField } from "../../features/page-builder/section-editors/registry-core";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { localizedWidgetOption } from "../../features/page-builder/section-editors/widget-localization";
import {
  createEmptyFeatureHighlight,
  featureHighlightTones,
  moveFeatureHighlight,
  readFeatureHighlights,
  writeFeatureHighlights,
  type FeatureHighlightEditorItem,
  type FeatureHighlightTone
} from "./feature-highlights-editor-state";

function newHighlightId() {
  return globalThis.crypto?.randomUUID
    ? `feature-highlight-${globalThis.crypto.randomUUID()}`
    : `feature-highlight-${Date.now()}`;
}

export function FeatureHighlightsEditor({
  onChange,
  preset,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  preset: "capabilityColumns" | "useCasesSlider";
  value: WidgetEditorValue;
}>) {
  const translator = useOptionalAdminI18n();
  const { number, t } = translator;
  const { api } = useAuth();
  const destinationOptions = useCmsDestinationOptions(api);
  const featureOptions = useFeatureReferenceOptions();
  const highlights = readFeatureHighlights(value);
  const itemLabel = t(
    preset === "capabilityColumns" ? "widgets.feature.capability" : "widgets.feature.useCase"
  );
  const maxItems = preset === "capabilityColumns" ? 6 : undefined;
  const commit = (next: readonly FeatureHighlightEditorItem[]) =>
    onChange(writeFeatureHighlights(value, next));
  const update = (
    index: number,
    updateHighlight: (highlight: FeatureHighlightEditorItem) => FeatureHighlightEditorItem
  ) => {
    const next = [...highlights];
    const current = next[index];
    if (!current) return;
    next[index] = updateHighlight(current);
    commit(next);
  };

  const recommendedSize = preset === "capabilityColumns" ? "1200 × 900" : "1600 × 900";
  const kind = preset === "capabilityColumns" ? "capability" : "useCase";
  return (
    <SortableItemCards
      items={highlights}
      labels={{
        title: itemLabel,
        description:
          t("widgets.feature.sourceHint") +
          (maxItems ? " " + t("widgets.feature.limit", { count: number(maxItems) }) : ""),
        add: t(`widgets.feature.add.${kind}`),
        item: itemLabel,
        empty: t(`widgets.feature.empty.${kind}`),
        untitled: t(`widgets.feature.untitled.${kind}`)
      }}
      commit={commit}
      maximum={maxItems}
      move={moveFeatureHighlight}
      create={() => createEmptyFeatureHighlight(newHighlightId())}
      titleFor={featureOptions.titleFor}
    >
      {(highlight, index) => (
        <>
          <FeatureReferenceSelect
            cards={highlights}
            index={index}
            source={featureOptions}
            onChange={(next) =>
              update(index, (current) =>
                changeCardSource(current, next, createEmptyFeatureHighlight)
              )
            }
          />
          {!highlight.featurePageId && !highlight.featureCategoryId ? (
            <div className="grid cols-2 showcase-card-editor__fields">
              <LocalizedField
                hint={managedTextInputHintForField("title", "text", translator)}
                label={t(
                  preset === "useCasesSlider"
                    ? "widgets.display.slideTitle"
                    : "widgets.feature.title"
                )}
                onChange={(language, next) =>
                  update(index, (current) => ({
                    ...current,
                    title: { ...current.title, [language]: next }
                  }))
                }
                value={highlight.title}
              />
              <LocalizedField
                hint={managedTextInputHintForField("heading", "text", translator)}
                label={t(
                  preset === "useCasesSlider"
                    ? "widgets.display.slideHeading"
                    : "widgets.feature.heading"
                )}
                onChange={(language, next) =>
                  update(index, (current) => ({
                    ...current,
                    heading: { ...current.heading, [language]: next }
                  }))
                }
                value={highlight.heading}
              />
              <LocalizedField
                hint={managedTextInputHintForField("description", "formattedText", translator)}
                kind="formattedText"
                label={t("widgets.feature.descriptionField")}
                onChange={(language, next) =>
                  update(index, (current) => ({
                    ...current,
                    description: { ...current.description, [language]: next }
                  }))
                }
                value={highlight.description}
              />
              <CtaEditor
                error={destinationOptions.error}
                id={`feature-highlight-${highlight.id}`}
                isLoading={destinationOptions.isLoading}
                label={t("widgets.feature.action")}
                onChange={(next) =>
                  update(index, (current) => ({
                    ...current,
                    actionExternalLinkKey: next.externalLinkKey,
                    actionLabel: { ar: next.labelAr, en: next.labelEn },
                    actionLink: next.link,
                    actionPageId: next.pageId
                  }))
                }
                options={destinationOptions.data ?? { externalLinks: [], pages: [] }}
                value={{
                  externalLinkKey: highlight.actionExternalLinkKey,
                  labelAr: highlight.actionLabel.ar,
                  labelEn: highlight.actionLabel.en,
                  link: highlight.actionLink,
                  pageId: highlight.actionPageId
                }}
              />
              <LocalizedField
                hint={managedTextInputHintForField("boardTitle", "text", translator)}
                label={t(
                  preset === "useCasesSlider"
                    ? "widgets.display.artworkTitle"
                    : "widgets.feature.boardTitle"
                )}
                onChange={(language, next) =>
                  update(index, (current) => ({
                    ...current,
                    boardTitle: { ...current.boardTitle, [language]: next }
                  }))
                }
                value={highlight.boardTitle}
              />
            </div>
          ) : null}
          {!highlight.featurePageId ? (
            <div className="showcase-card-editor__media-field">
              <CompositionImagePicker
                mediaPath={["featureHighlights", highlight.id, "mediaId"]}
                recommendedSize={recommendedSize}
                label={t(
                  highlight.featureCategoryId
                    ? "widgets.feature.categoryMedia"
                    : preset === "useCasesSlider"
                      ? "widgets.display.slideImage"
                      : "widgets.feature.image"
                )}
                onChange={(mediaId) => update(index, (current) => ({ ...current, mediaId }))}
                value={highlight.mediaId}
              />
            </div>
          ) : null}
          {preset === "capabilityColumns" ? (
            <ColorInput
              label={t("widgets.feature.colorTone")}
              color={toneColor(featureHighlightColors, highlight.tone)}
              presets={Object.values(featureHighlightColors)}
              onChange={(hex) =>
                update(index, (current) => ({
                  ...current,
                  tone: colorTone(featureHighlightColors, hex)
                }))
              }
            />
          ) : (
            <Field label={t("widgets.feature.colorTone")}>
              <SelectInput
                onChange={(event) =>
                  update(index, (current) => ({
                    ...current,
                    tone: event.target.value as FeatureHighlightTone
                  }))
                }
                value={highlight.tone}
              >
                {featureHighlightTones.map((tone) => (
                  <option key={tone} value={tone}>
                    {localizedWidgetOption(tone, translator)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
        </>
      )}
    </SortableItemCards>
  );
}
