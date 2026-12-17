type JsonPrimitive = boolean | number | string | null;
export type PublicCtaSeedValue = JsonPrimitive | PublicCtaSeedObject | PublicCtaSeedValue[];
export type PublicCtaSeedObject = { [key: string]: PublicCtaSeedValue | undefined };

export interface CollectionCtaState {
  id: string;
  ordering: number;
  titleAr: string;
  titleEn: string;
  ctaLabelAr: string | null;
  ctaLabelEn: string | null;
}

export interface CollectionCtaSeedSignature {
  id: string;
  ordering: number;
  titleAr: string;
  titleEn: string;
  ctaLabelAr: string;
  ctaLabelEn: string;
}

export interface PublicCtaSeedUpgrade {
  legacy: PublicCtaSeedObject;
  upgraded: PublicCtaSeedObject;
}

export interface PublicCtaWidgetState {
  key: string;
  ordering: number;
  contentAr: PublicCtaSeedObject;
  contentEn: PublicCtaSeedObject;
  config: PublicCtaSeedObject;
}

export interface PublicCtaWidgetUpgradeResult extends PublicCtaWidgetState {
  changed: boolean;
}

const repeatedContentKeys = ["benefits", "cards", "cards_grid", "solutions"] as const;

function sameJson(
  left: PublicCtaSeedValue | undefined,
  right: PublicCtaSeedValue | undefined
): boolean {
  if (left === right) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameJson(value, right[index]))
    );
  }
  if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) {
    return false;
  }
  const leftKeys = Object.keys(left)
    .filter((key) => left[key] !== undefined)
    .sort();
  const rightKeys = Object.keys(right)
    .filter((key) => right[key] !== undefined)
    .sort();
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every((key, index) => key === rightKeys[index] && sameJson(left[key], right[key]))
  );
}

function objectValue(value: PublicCtaSeedValue | undefined): PublicCtaSeedObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}

function presentationPreset(config: PublicCtaSeedObject) {
  const presentation = objectValue(config.presentation);
  return typeof presentation?.preset === "string" ? presentation.preset : "";
}

export function upgradeCollectionCtaLabels(
  current: CollectionCtaState,
  knownSeed: CollectionCtaSeedSignature
): Pick<CollectionCtaState, "ctaLabelAr" | "ctaLabelEn"> | null {
  if (
    current.id !== knownSeed.id ||
    current.ordering !== knownSeed.ordering ||
    current.titleAr !== knownSeed.titleAr ||
    current.titleEn !== knownSeed.titleEn ||
    current.ctaLabelAr !== null ||
    current.ctaLabelEn !== null
  ) {
    return null;
  }

  return { ctaLabelAr: knownSeed.ctaLabelAr, ctaLabelEn: knownSeed.ctaLabelEn };
}

export function upgradePublicCtaSeed(
  current: PublicCtaSeedObject,
  knownSeed: PublicCtaSeedUpgrade
): PublicCtaSeedObject | null {
  if (!sameJson(current, knownSeed.legacy)) return null;
  return structuredClone(knownSeed.upgraded);
}

function upgradeRepeatedContent(
  current: PublicCtaSeedObject,
  desired: PublicCtaSeedObject
): { changed: boolean; value: PublicCtaSeedObject } {
  const value = structuredClone(current);
  let changed = false;

  for (const key of repeatedContentKeys) {
    const currentItems = current[key];
    const desiredItems = desired[key];
    if (!Array.isArray(currentItems) || !Array.isArray(desiredItems)) continue;
    if (currentItems.length !== desiredItems.length) continue;

    const nextItems = currentItems.map((item, ordering) => {
      const currentItem = objectValue(item);
      const desiredItem = objectValue(desiredItems[ordering]);
      if (!currentItem || !desiredItem) return item;

      const ctaKeys = [
        "actionExternalLinkKey",
        "actionLabel",
        "actionLink",
        "actionPageId",
        "buttonLabel",
        "ctaLabel",
        "ctaPageId",
        "externalLinkKey",
        "link"
      ];
      const missingCtaKeys = ctaKeys.filter(
        (field) => desiredItem[field] !== undefined && currentItem[field] === undefined
      );
      if (missingCtaKeys.length === 0) return item;
      const legacyItem = Object.fromEntries(
        Object.entries(desiredItem).filter(([field]) => !missingCtaKeys.includes(field))
      ) as PublicCtaSeedObject;

      const legacyWithOrdering = { ...legacyItem, ordering };
      const currentWithOrdering = { ...currentItem, ordering };
      const desiredWithOrdering = { ...desiredItem, ordering };
      const upgraded = upgradePublicCtaSeed(currentWithOrdering, {
        legacy: legacyWithOrdering,
        upgraded: desiredWithOrdering
      });
      if (!upgraded) return item;
      const stored = { ...upgraded };
      delete stored.ordering;
      changed = true;
      return stored;
    });

    if (changed) value[key] = nextItems;
  }

  return { changed, value };
}

export function upgradePublicCtaWidget(
  current: PublicCtaWidgetState,
  desired: PublicCtaWidgetState
): PublicCtaWidgetUpgradeResult {
  if (
    current.key !== desired.key ||
    current.ordering !== desired.ordering ||
    presentationPreset(current.config) !== presentationPreset(desired.config)
  ) {
    return { ...structuredClone(current), changed: false };
  }

  const ar = upgradeRepeatedContent(current.contentAr, desired.contentAr);
  const en = upgradeRepeatedContent(current.contentEn, desired.contentEn);
  return {
    ...structuredClone(current),
    changed: ar.changed || en.changed,
    contentAr: ar.value,
    contentEn: en.value
  };
}
