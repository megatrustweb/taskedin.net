"use client";

import { SortableItemCards } from "./sortable-item-cards";
import { X } from "lucide-react";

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
import { Button, Field, SelectInput } from "../ui";
import { managedTextInputHintForField } from "../../features/page-builder/section-editors/registry-core";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  createEmptyShowcaseCard,
  moveShowcaseCard,
  readFeaturesWheelTerminalCard,
  readShowcaseCards,
  writeFeaturesWheelTerminalCard,
  writeShowcaseCards,
  type FeaturesWheelTerminalCard,
  type ShowcaseEditorCard
} from "./showcase-card-editor-state";

function newCardId() {
  return globalThis.crypto?.randomUUID
    ? `showcase-card-${globalThis.crypto.randomUUID()}`
    : `showcase-card-${Date.now()}`;
}

export function ShowcaseCardsEditor({
  value,
  onChange,
  presentation = "showcaseSlider"
}: Readonly<{
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
  presentation?: "featuresWheelV2" | "showcaseSlider";
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const { api } = useAuth();
  const destinationOptions = useCmsDestinationOptions(api);
  const featureOptions = useFeatureReferenceOptions();
  const cards = readShowcaseCards(value);
  const commit = (next: readonly ShowcaseEditorCard[]) => onChange(writeShowcaseCards(value, next));
  const update = (index: number, updateCard: (card: ShowcaseEditorCard) => ShowcaseEditorCard) => {
    const next = [...cards];
    const current = next[index];
    if (!current) return;
    next[index] = updateCard(current);
    commit(next);
  };
  const wheelPresentation = presentation === "featuresWheelV2";
  const terminalCard = readFeaturesWheelTerminalCard(value);
  const updateTerminalCard = (
    updateCard: (card: FeaturesWheelTerminalCard) => FeaturesWheelTerminalCard
  ) => onChange(writeFeaturesWheelTerminalCard(value, updateCard(terminalCard)));

  const recommendedSize = wheelPresentation ? "1200 × 900" : "1280 × 800";

  return (
    <>
      <SortableItemCards
        items={cards}
        labels={{
          title: t("widgets.showcase.title"),
          description: t("widgets.feature.sourceHint"),
          add: t("widgets.actions.addCard"),
          item: t("widgets.showcase.item"),
          empty: t("widgets.showcase.empty"),
          untitled: t("widgets.showcase.untitled")
        }}
        commit={commit}
        maximum={24}
        move={moveShowcaseCard}
        create={() => createEmptyShowcaseCard(newCardId())}
        titleFor={featureOptions.titleFor}
      >
        {(card, index) => (
          <>
            <FeatureReferenceSelect
              cards={cards}
              index={index}
              source={featureOptions}
              onChange={(next) =>
                update(index, (current) => changeCardSource(current, next, createEmptyShowcaseCard))
              }
            />
            {!card.featurePageId && !card.featureCategoryId ? (
              <div className="grid cols-2 showcase-card-editor__fields">
                <LocalizedField
                  hint={managedTextInputHintForField("title", "text", translator)}
                  label={t("widgets.showcase.badge")}
                  onChange={(language, next) =>
                    update(index, (current) => ({
                      ...current,
                      title: { ...current.title, [language]: next }
                    }))
                  }
                  value={card.title}
                />
                <LocalizedField
                  hint={managedTextInputHintForField("description", "formattedText", translator)}
                  kind="formattedText"
                  label={t("widgets.showcase.descriptionField")}
                  onChange={(language, next) =>
                    update(index, (current) => ({
                      ...current,
                      description: { ...current.description, [language]: next }
                    }))
                  }
                  value={card.description}
                />
                {!wheelPresentation ? (
                  <div className="showcase-card-editor__media-field">
                    <CompositionImagePicker
                      label={t("widgets.showcase.icon")}
                      recommendedSize="128 × 128"
                      onChange={(iconMediaId) =>
                        update(index, (current) => ({ ...current, iconMediaId }))
                      }
                      value={card.iconMediaId}
                    />
                    {card.iconMediaId ? (
                      <Button
                        onClick={() =>
                          update(index, (current) => ({ ...current, iconMediaId: "" }))
                        }
                        type="button"
                        variant="secondary"
                      >
                        <X aria-hidden size={14} /> {t("common.actions.clear")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                <CtaEditor
                  error={destinationOptions.error}
                  id={`showcase-card-${card.id}`}
                  isLoading={destinationOptions.isLoading}
                  label={t("widgets.showcase.action")}
                  onChange={(next) =>
                    update(index, (current) => ({
                      ...current,
                      ctaLabel: { ar: next.labelAr, en: next.labelEn },
                      ctaPageId: next.pageId,
                      externalLinkKey: next.externalLinkKey,
                      link: next.link
                    }))
                  }
                  options={destinationOptions.data ?? { externalLinks: [], pages: [] }}
                  value={{
                    externalLinkKey: card.externalLinkKey,
                    labelAr: card.ctaLabel.ar,
                    labelEn: card.ctaLabel.en,
                    link: card.link,
                    pageId: card.ctaPageId
                  }}
                />
                <Field label={t("widgets.showcase.destination")}>
                  <SelectInput
                    onChange={(event) =>
                      update(index, (current) => ({
                        ...current,
                        openInNewTab: event.target.value === "new"
                      }))
                    }
                    value={card.openInNewTab ? "new" : "same"}
                  >
                    <option value="same">{t("widgets.showcase.destination.same")}</option>
                    <option value="new">{t("widgets.showcase.destination.new")}</option>
                  </SelectInput>
                </Field>
              </div>
            ) : null}
            {!card.featurePageId ? (
              <div className="showcase-card-editor__media-field">
                <CompositionImagePicker
                  recommendedSize={recommendedSize}
                  label={t(
                    card.featureCategoryId
                      ? "widgets.feature.categoryMedia"
                      : "widgets.showcase.image"
                  )}
                  onChange={(imageMediaId) =>
                    update(index, (current) => ({ ...current, imageMediaId }))
                  }
                  value={card.imageMediaId}
                />
                {card.imageMediaId ? (
                  <Button
                    onClick={() => update(index, (current) => ({ ...current, imageMediaId: "" }))}
                    type="button"
                    variant="secondary"
                  >
                    <X aria-hidden size={14} /> {t("common.actions.clear")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </SortableItemCards>
      {presentation === "featuresWheelV2" ? (
        <details className="showcase-card-editor showcase-card-editor--terminal" open>
          <summary>
            <strong>{t("widgets.showcase.terminal.item")}</strong>
            <span>
              {terminalCard.wheelLabel[translator.locale] ||
                terminalCard.wheelLabel.en ||
                terminalCard.wheelLabel.ar ||
                t("widgets.showcase.terminal.fallback")}
            </span>
          </summary>
          <header className="showcase-card-editor__header">
            <strong>{t("widgets.showcase.terminal.heading")}</strong>
            <p className="muted">{t("widgets.showcase.terminal.description")}</p>
          </header>
          <div className="grid cols-2 showcase-card-editor__fields">
            <LocalizedField
              label={t("widgets.showcase.terminal.wheelLabel")}
              onChange={(language, next) =>
                updateTerminalCard((current) => ({
                  ...current,
                  wheelLabel: { ...current.wheelLabel, [language]: next }
                }))
              }
              value={terminalCard.wheelLabel}
            />
            <LocalizedField
              hint={managedTextInputHintForField("title", "text", translator)}
              kind="textarea"
              label={t("widgets.showcase.terminal.title")}
              onChange={(language, next) =>
                updateTerminalCard((current) => ({
                  ...current,
                  title: { ...current.title, [language]: next }
                }))
              }
              value={terminalCard.title}
            />
            <CtaEditor
              error={destinationOptions.error}
              id="features-wheel-v2-terminal-card"
              isLoading={destinationOptions.isLoading}
              label={t("widgets.showcase.terminal.action")}
              onChange={(next) =>
                updateTerminalCard((current) => ({
                  ...current,
                  ctaLabel: { ar: next.labelAr, en: next.labelEn },
                  ctaPageId: next.pageId,
                  externalLinkKey: next.externalLinkKey,
                  link: next.link
                }))
              }
              options={destinationOptions.data ?? { externalLinks: [], pages: [] }}
              value={{
                externalLinkKey: terminalCard.externalLinkKey,
                labelAr: terminalCard.ctaLabel.ar,
                labelEn: terminalCard.ctaLabel.en,
                link: terminalCard.link,
                pageId: terminalCard.ctaPageId
              }}
            />
            <Field label={t("widgets.showcase.destination")}>
              <SelectInput
                onChange={(event) =>
                  updateTerminalCard((current) => ({
                    ...current,
                    openInNewTab: event.target.value === "new"
                  }))
                }
                value={terminalCard.openInNewTab ? "new" : "same"}
              >
                <option value="same">{t("widgets.showcase.destination.same")}</option>
                <option value="new">{t("widgets.showcase.destination.new")}</option>
              </SelectInput>
            </Field>
          </div>
        </details>
      ) : null}
    </>
  );
}
