/** Shared by the editor, write validation and SSR. Never accept a CSS value from content. */
export const blockButtonStyles = [
  "main1",
  "main2",
  "secondary1",
  "secondary2",
  "slideArrow",
  "cardAccent"
] as const;
export type BlockButtonStyle = (typeof blockButtonStyles)[number];
const slots = [
  "primary",
  "secondary",
  "cards",
  "terminal",
  "quote",
  "trial",
  "featured",
  "email",
  "phone",
  "whatsapp"
] as const;
export type BlockButtonSlot = (typeof slots)[number] | `card:${string}`;

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isBlockButtonStyle(value: unknown): value is BlockButtonStyle {
  return typeof value === "string" && (blockButtonStyles as readonly string[]).includes(value);
}

const cardPattern = /^card:[a-zA-Z0-9_-]{1,128}$/u;
const knownSlots = new Set<string>(slots);

export function isBlockButtonStyles(value: unknown): value is Record<string, BlockButtonStyle> {
  if (!isObject(value)) return false;
  const keys = Object.keys(value);
  return (
    keys.length <= 128 &&
    keys.every(
      (key) => (knownSlots.has(key) || cardPattern.test(key)) && isBlockButtonStyle(value[key])
    )
  );
}

/** Keep a card override attached to its identity through reordering and locale changes. */
export function cardButtonSlot(item: unknown, index: number): BlockButtonSlot {
  if (isObject(item)) {
    for (const key of [item.id, item.featurePageId]) {
      if (typeof key === "string" && cardPattern.test(`card:${key}`)) return `card:${key}`;
    }
  }
  return `card:position-${index + 1}`;
}

export function blockButtonStyle(
  config: Record<string, unknown> | undefined,
  slot: BlockButtonSlot
): BlockButtonStyle | undefined {
  const styles = config?.buttonStyles;
  if (!isObject(styles)) return undefined;
  const value = styles[slot] ?? (slot.startsWith("card:") ? styles.cards : undefined);
  return isBlockButtonStyle(value) ? value : undefined;
}
