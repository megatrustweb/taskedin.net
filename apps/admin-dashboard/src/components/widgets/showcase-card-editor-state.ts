import type { JsonObject, JsonValue } from "../../lib/types";
import type { CtaFieldBindings } from "../cta/destination-picker-state";

export type ShowcaseEditorValue = {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
};

export type ShowcaseEditorCard = {
  ctaLabel: { ar: string; en: string };
  ctaPageId: string;
  description: { ar: string; en: string };
  externalLinkKey: string;
  featurePageId?: string;
  featureCategoryId?: string;
  featurePresentationId?: string;
  iconMediaId: string;
  id: string;
  imageMediaId: string;
  link: string;
  openInNewTab: boolean;
  title: { ar: string; en: string };
};

export type FeaturesWheelTerminalCard = {
  ctaLabel: { ar: string; en: string };
  ctaPageId: string;
  externalLinkKey: string;
  link: string;
  openInNewTab: boolean;
  title: { ar: string; en: string };
  wheelLabel: { ar: string; en: string };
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

function booleanValue(value: JsonValue | undefined) {
  return value === true;
}

function cardId(card: JsonObject, index: number) {
  return stringValue(card.id).trim() || `showcase-card-${index + 1}`;
}

export function createEmptyShowcaseCard(id: string): ShowcaseEditorCard {
  return {
    ctaLabel: { ar: "", en: "" },
    ctaPageId: "",
    description: { ar: "", en: "" },
    externalLinkKey: "",
    iconMediaId: "",
    id,
    imageMediaId: "",
    link: "",
    openInNewTab: false,
    title: { ar: "", en: "" }
  };
}

export function readShowcaseCards(value: Pick<ShowcaseEditorValue, "contentAr" | "contentEn">) {
  const english = arrayValue(value.contentEn.cards_grid ?? value.contentEn.cards);
  const arabic = arrayValue(value.contentAr.cards_grid ?? value.contentAr.cards);
  const englishById = new Map(english.map((card, index) => [cardId(card, index), card]));
  const arabicById = new Map(arabic.map((card, index) => [cardId(card, index), card]));
  const ids = [...english.map(cardId), ...arabic.map(cardId).filter((id) => !englishById.has(id))];

  return ids.map((id) => {
    const en = englishById.get(id) ?? {};
    const ar = arabicById.get(id) ?? {};
    const shared = Object.keys(en).length > 0 ? en : ar;
    return {
      ctaLabel: { ar: stringValue(ar.ctaLabel), en: stringValue(en.ctaLabel) },
      ctaPageId: stringValue(shared.ctaPageId) || stringValue(ar.ctaPageId),
      description: { ar: stringValue(ar.description), en: stringValue(en.description) },
      externalLinkKey: stringValue(shared.externalLinkKey) || stringValue(ar.externalLinkKey),
      ...(shared.featureCategoryId
        ? { featureCategoryId: stringValue(shared.featureCategoryId) }
        : {}),
      ...(shared.featurePageId ? { featurePageId: stringValue(shared.featurePageId) } : {}),
      ...(shared.featurePresentationId
        ? { featurePresentationId: stringValue(shared.featurePresentationId) }
        : {}),
      iconMediaId: stringValue(shared.iconMediaId) || stringValue(ar.iconMediaId),
      id,
      imageMediaId: stringValue(shared.imageMediaId) || stringValue(ar.imageMediaId),
      link: stringValue(shared.link) || stringValue(ar.link),
      openInNewTab: booleanValue(shared.openInNewTab) || booleanValue(ar.openInNewTab),
      title: { ar: stringValue(ar.title), en: stringValue(en.title) }
    } satisfies ShowcaseEditorCard;
  });
}

export function readFeaturesWheelTerminalCard(
  value: Pick<ShowcaseEditorValue, "contentAr" | "contentEn">
): FeaturesWheelTerminalCard {
  const en = objectValue(value.contentEn.terminalCard);
  const ar = objectValue(value.contentAr.terminalCard);
  const shared = Object.keys(en).length > 0 ? en : ar;
  return {
    ctaLabel: { ar: stringValue(ar.ctaLabel), en: stringValue(en.ctaLabel) },
    ctaPageId: stringValue(shared.ctaPageId) || stringValue(ar.ctaPageId),
    externalLinkKey: stringValue(shared.externalLinkKey) || stringValue(ar.externalLinkKey),
    link: stringValue(shared.link) || stringValue(ar.link),
    openInNewTab: booleanValue(shared.openInNewTab) || booleanValue(ar.openInNewTab),
    title: { ar: stringValue(ar.title), en: stringValue(en.title) },
    wheelLabel: { ar: stringValue(ar.wheelLabel), en: stringValue(en.wheelLabel) }
  };
}

function serializedCard(card: ShowcaseEditorCard, language: "ar" | "en"): JsonObject {
  if (card.featureCategoryId) {
    return {
      id: card.id,
      featureCategoryId: card.featureCategoryId,
      ...(card.imageMediaId ? { imageMediaId: card.imageMediaId } : {})
    };
  }
  if (card.featurePageId) {
    return {
      id: card.id,
      featurePageId: card.featurePageId,
      ...(card.featurePresentationId ? { featurePresentationId: card.featurePresentationId } : {})
    };
  }
  return {
    id: card.id,
    title: card.title[language],
    description: card.description[language],
    ...(card.ctaLabel[language] ? { ctaLabel: card.ctaLabel[language] } : {}),
    ...(card.ctaPageId ? { ctaPageId: card.ctaPageId } : {}),
    ...(card.externalLinkKey ? { externalLinkKey: card.externalLinkKey } : {}),
    ...(card.iconMediaId ? { iconMediaId: card.iconMediaId } : {}),
    ...(card.imageMediaId ? { imageMediaId: card.imageMediaId } : {}),
    ...(card.link ? { link: card.link } : {}),
    ...(card.openInNewTab ? { openInNewTab: true } : {})
  };
}

export function writeShowcaseCards<Value extends ShowcaseEditorValue>(
  value: Value,
  cards: readonly ShowcaseEditorCard[]
): Value {
  return {
    ...value,
    contentAr: {
      ...value.contentAr,
      cards_grid: cards.map((card) => serializedCard(card, "ar"))
    },
    contentEn: {
      ...value.contentEn,
      cards_grid: cards.map((card) => serializedCard(card, "en"))
    }
  };
}

function serializedTerminalCard(
  card: FeaturesWheelTerminalCard,
  language: "ar" | "en"
): JsonObject {
  return {
    title: card.title[language],
    wheelLabel: card.wheelLabel[language],
    ...(card.ctaLabel[language] ? { ctaLabel: card.ctaLabel[language] } : {}),
    ...(card.ctaPageId ? { ctaPageId: card.ctaPageId } : {}),
    ...(card.externalLinkKey ? { externalLinkKey: card.externalLinkKey } : {}),
    ...(card.link ? { link: card.link } : {}),
    ...(card.openInNewTab ? { openInNewTab: true } : {})
  };
}

export function writeFeaturesWheelTerminalCard<Value extends ShowcaseEditorValue>(
  value: Value,
  card: FeaturesWheelTerminalCard
): Value {
  return {
    ...value,
    contentAr: {
      ...value.contentAr,
      terminalCard: serializedTerminalCard(card, "ar")
    },
    contentEn: {
      ...value.contentEn,
      terminalCard: serializedTerminalCard(card, "en")
    }
  };
}

export function moveShowcaseCard(
  cards: readonly ShowcaseEditorCard[],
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

export function updateShowcaseCardDestination<Value extends ShowcaseEditorValue>(
  value: Value,
  id: string,
  destination: CtaFieldBindings
): Value {
  return writeShowcaseCards(
    value,
    readShowcaseCards(value).map((card) =>
      card.id === id
        ? {
            ...card,
            ctaPageId: destination.pageId,
            externalLinkKey: destination.externalLinkKey,
            link: destination.link
          }
        : card
    )
  );
}
