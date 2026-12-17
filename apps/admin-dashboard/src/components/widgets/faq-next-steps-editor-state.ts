import type { JsonObject, JsonValue } from "../../lib/types";
import type { CtaFieldBindings } from "../cta/destination-picker-state";

export type FaqNextStepsEditorValue = {
  contentAr: JsonObject;
  contentEn: JsonObject;
};

export type FaqNextStepCard = {
  actionExternalLinkKey: string;
  actionLabel: { ar: string; en: string };
  actionLink: string;
  actionPageId: string;
  description: { ar: string; en: string };
  iconKey: string;
  id: string;
  title: { ar: string; en: string };
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function arrayValue(value: JsonValue | undefined) {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

function cardId(card: JsonObject, index: number) {
  return stringValue(card.id).trim() || `faq-next-step-${index + 1}`;
}

export function createEmptyFaqNextStepCard(id: string): FaqNextStepCard {
  return {
    actionExternalLinkKey: "",
    actionLabel: { ar: "", en: "" },
    actionLink: "",
    actionPageId: "",
    description: { ar: "", en: "" },
    iconKey: "grid",
    id,
    title: { ar: "", en: "" }
  };
}

export function readFaqNextStepCards(value: FaqNextStepsEditorValue): FaqNextStepCard[] {
  const english = arrayValue(value.contentEn.cards);
  const arabic = arrayValue(value.contentAr.cards);
  const englishById = new Map(english.map((card, index) => [cardId(card, index), card]));
  const arabicById = new Map(arabic.map((card, index) => [cardId(card, index), card]));
  const ids = [...english.map(cardId), ...arabic.map(cardId).filter((id) => !englishById.has(id))];

  return ids.map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    return {
      actionExternalLinkKey:
        stringValue(en.actionExternalLinkKey) || stringValue(ar.actionExternalLinkKey),
      actionLabel: { ar: stringValue(ar.actionLabel), en: stringValue(en.actionLabel) },
      actionLink: stringValue(en.actionLink) || stringValue(ar.actionLink),
      actionPageId: stringValue(en.actionPageId) || stringValue(ar.actionPageId),
      description: { ar: stringValue(ar.description), en: stringValue(en.description) },
      iconKey: stringValue(en.iconKey) || stringValue(ar.iconKey) || "grid",
      id,
      title: { ar: stringValue(ar.title), en: stringValue(en.title) }
    };
  });
}

function serializedCard(card: FaqNextStepCard, language: "ar" | "en"): JsonObject {
  return {
    actionLabel: card.actionLabel[language],
    ...(card.actionExternalLinkKey ? { actionExternalLinkKey: card.actionExternalLinkKey } : {}),
    ...(card.actionLink ? { actionLink: card.actionLink } : {}),
    ...(card.actionPageId ? { actionPageId: card.actionPageId } : {}),
    description: card.description[language],
    iconKey: card.iconKey,
    id: card.id,
    title: card.title[language]
  };
}

export function writeFaqNextStepCards<Value extends FaqNextStepsEditorValue>(
  value: Value,
  cards: readonly FaqNextStepCard[]
): Value {
  return {
    ...value,
    contentAr: { ...value.contentAr, cards: cards.map((card) => serializedCard(card, "ar")) },
    contentEn: { ...value.contentEn, cards: cards.map((card) => serializedCard(card, "en")) }
  };
}

export function moveFaqNextStepCard(
  cards: readonly FaqNextStepCard[],
  fromIndex: number,
  toIndex: number
) {
  if (
    fromIndex < 0 ||
    fromIndex >= cards.length ||
    toIndex < 0 ||
    toIndex >= cards.length ||
    fromIndex === toIndex
  ) {
    return [...cards];
  }
  const next = [...cards];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
}

export function updateFaqNextStepDestination<Value extends FaqNextStepsEditorValue>(
  value: Value,
  id: string,
  destination: CtaFieldBindings
): Value {
  return writeFaqNextStepCards(
    value,
    readFaqNextStepCards(value).map((card) =>
      card.id === id
        ? {
            ...card,
            actionExternalLinkKey: destination.externalLinkKey,
            actionLink: destination.link,
            actionPageId: destination.pageId
          }
        : card
    )
  );
}
