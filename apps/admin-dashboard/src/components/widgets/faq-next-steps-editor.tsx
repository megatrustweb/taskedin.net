"use client";

import { SortableItemCards } from "./sortable-item-cards";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";
import { BlockIconPicker } from "./block-icon-picker";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  createEmptyFaqNextStepCard,
  moveFaqNextStepCard,
  readFaqNextStepCards,
  writeFaqNextStepCards,
  type FaqNextStepCard
} from "./faq-next-steps-editor-state";

function newCardId(prefix: string) {
  return globalThis.crypto?.randomUUID
    ? `${prefix}-${globalThis.crypto.randomUUID()}`
    : `${prefix}-${Date.now()}`;
}

export function FaqNextStepsEditor({
  value,
  onChange,
  ariaLabel,
  description,
  emptyLabel,
  idPrefix = "faq-next-step",
  itemLabel,
  iconOptions,
  defaultIconKey = "grid",
  maxCards = 4,
  title
}: Readonly<{
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
  ariaLabel?: string;
  description?: string;
  emptyLabel?: string;
  idPrefix?: string;
  itemLabel?: string;
  iconOptions?: readonly { label: string; value: string }[];
  defaultIconKey?: string;
  maxCards?: number;
  title?: string;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const resolvedTitle = title ?? t("widgets.faqNext.title");
  const resolvedDescription = description ?? t("widgets.faqNext.description");
  const resolvedEmptyLabel = emptyLabel ?? t("widgets.faqNext.empty");
  const resolvedItemLabel = itemLabel ?? t("widgets.faqNext.item");
  const { api } = useAuth();
  const destinationOptions = useCmsDestinationOptions(api);
  const cards = readFaqNextStepCards(value);
  const commit = (next: readonly FaqNextStepCard[]) => onChange(writeFaqNextStepCards(value, next));
  const update = (index: number, updateCard: (card: FaqNextStepCard) => FaqNextStepCard) => {
    const next = [...cards];
    const current = next[index];
    if (!current) return;
    next[index] = updateCard(current);
    commit(next);
  };

  return (
    <SortableItemCards
      items={cards}
      maximum={maxCards}
      labels={{
        title: resolvedTitle,
        ariaLabel,
        description: resolvedDescription,
        item: resolvedItemLabel,
        empty: resolvedEmptyLabel,
        add: t("widgets.actions.addCard")
      }}
      commit={commit}
      move={moveFaqNextStepCard}
      create={() => ({
        ...createEmptyFaqNextStepCard(newCardId(idPrefix)),
        iconKey: defaultIconKey
      })}
    >
      {(card, index) => (
        <div className="grid cols-2 showcase-card-editor__fields">
          <BlockIconPicker
            label={t("widgets.faqNext.icon")}
            value={card.iconKey}
            options={
              iconOptions ?? [
                { value: "grid", label: t("widgets.faqNext.icon.features") },
                { value: "tag", label: t("widgets.faqNext.icon.pricing") },
                { value: "play", label: t("widgets.faqNext.icon.onboarding") },
                { value: "message", label: t("widgets.faqNext.icon.support") },
                { value: "help", label: t("widgets.faqNext.icon.faq") }
              ]
            }
            onChange={(iconKey) => update(index, (current) => ({ ...current, iconKey }))}
          />
          <LocalizedField
            initialLanguage={locale}
            label={t("widgets.faqNext.titleField")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                title: { ...current.title, [language]: next }
              }))
            }
            value={card.title}
          />
          <LocalizedField
            initialLanguage={locale}
            kind="formattedText"
            label={t("widgets.faqNext.descriptionField")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                description: { ...current.description, [language]: next }
              }))
            }
            value={card.description}
          />
          <CtaEditor
            error={destinationOptions.error}
            id={`next-step-${card.id}`}
            isLoading={destinationOptions.isLoading}
            label={t("widgets.faqNext.action")}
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
              externalLinkKey: card.actionExternalLinkKey,
              labelAr: card.actionLabel.ar,
              labelEn: card.actionLabel.en,
              link: card.actionLink,
              pageId: card.actionPageId
            }}
          />
        </div>
      )}
    </SortableItemCards>
  );
}
