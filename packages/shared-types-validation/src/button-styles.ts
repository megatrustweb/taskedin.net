/** Shared by the editor, write validation and SSR. Never accept a CSS value from content. */
export const blockButtonStyles = [
  "main1",
  "main2",
  "secondary1",
  "secondary2",
  "slideArrow",
  "cardAccent",
  "headerPrimary",
  "headerOutline",
  "heroPrimary",
  "heroSecondary",
  "sectionPrimary",
  "sectionSecondary",
  "showcaseAction",
  "wheelAction",
  "orbitArrow",
  "accentLink",
  "backdrop",
  "backdropFooter",
  "planAction",
  "planHighlight",
  "trialLink",
  "solutionAction",
  "checklistLink",
  "articleLink",
  "bannerPrimary",
  "bannerSecondary"
] as const;
export type BlockButtonStyle = (typeof blockButtonStyles)[number];
/** Existing header actions inherit their emphasis until an editor picks a design. */
export function defaultHeaderButtonStyle(
  emphasis: "primary" | "secondary" | "text"
): BlockButtonStyle | undefined {
  if (emphasis === "text") return undefined;
  return emphasis === "secondary" ? "headerOutline" : "headerPrimary";
}

export const blockButtonSlots = [
  "primary",
  "secondary",
  "cards",
  "terminal",
  "quote",
  "highlighted",
  "trial",
  "featured",
  "email",
  "phone",
  "whatsapp"
] as const;
export type BlockButtonSlot = (typeof blockButtonSlots)[number] | `card:${string}`;

type ButtonDefaults = Partial<Record<(typeof blockButtonSlots)[number], BlockButtonStyle>>;
const splitActions = { primary: "sectionPrimary", secondary: "sectionSecondary" } as const;
const sectionAction = { primary: "sectionPrimary" } as const;

// A section owns its defaults even when it is placed on a different page.
// Keeping these out of the stored overrides lets existing snapshots inherit them.
const defaults = new Map<string, ButtonDefaults>([
  ["hero.homeHeroV2", { primary: "heroPrimary", secondary: "heroSecondary" }],
  ["benefits.mediaSplit", splitActions],
  ["benefits.editorialFeature", splitActions],
  ["cards_grid.showcaseSlider", { primary: "showcaseAction" }],
  ["cards_grid.featuresWheelV2", { cards: "wheelAction", terminal: "wheelAction" }],
  ["logo_grid.integrationsOrbit", sectionAction],
  ["feature_listing.capabilityColumns", { primary: "orbitArrow", cards: "accentLink" }],
  ["feature_listing.useCasesSlider", { primary: "backdropFooter", cards: "backdrop" }],
  [
    "pricing_teaser.default",
    {
      ...sectionAction,
      quote: "planAction",
      highlighted: "planHighlight",
      trial: "trialLink"
    }
  ],
  ["cards_grid.solutionTabs", { cards: "solutionAction" }],
  ["blog_listing.default", { ...sectionAction, cards: "articleLink" }],
  ["company_profile_download.default", sectionAction],
  ["faq_accordion.default", sectionAction],
  ["app_store_links.storeDownload", { primary: "heroPrimary", secondary: "heroSecondary" }],
  ["cta_banner.default", { primary: "bannerPrimary", secondary: "bannerSecondary" }]
]);

export function defaultBlockButtonStyle(
  rendererKey: string,
  preset: string,
  slot: BlockButtonSlot
): BlockButtonStyle | undefined {
  const group = defaults.get(`${rendererKey}.${preset}`);
  const key = slot.startsWith("card:") ? "cards" : slot;
  return group?.[key as keyof ButtonDefaults];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isBlockButtonStyle(value: unknown): value is BlockButtonStyle {
  return typeof value === "string" && (blockButtonStyles as readonly string[]).includes(value);
}

const cardPattern = /^card:[a-zA-Z0-9_-]{1,128}$/u;
const knownSlots = new Set<string>(blockButtonSlots);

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

export function inheritedButtonSlot(slot: BlockButtonSlot, styles: Record<string, unknown>) {
  if (slot.startsWith("card:")) return "cards";
  if (slot === "highlighted" && isBlockButtonStyle(styles.quote)) return "quote";
  return undefined;
}

/** Only emit an override when the selection differs from the actual native
 * action. This preserves the original responsive layout, icons and motion,
 * including when a single card opts back into its preset over a group style. */
export function blockButtonStyle(
  config: Record<string, unknown> | undefined,
  slot: BlockButtonSlot
): BlockButtonStyle | undefined {
  const styles = config?.buttonStyles;
  if (!isObject(styles)) return undefined;
  const source = inheritedButtonSlot(slot, styles);
  const value = styles[slot] ?? (source && styles[source]);
  if (!isBlockButtonStyle(value)) return undefined;
  const presentation = config?.presentation;
  if (!isObject(presentation) || typeof presentation.widgetKey !== "string") return value;
  const native = defaultBlockButtonStyle(
    presentation.widgetKey,
    typeof presentation.preset === "string" ? presentation.preset : "default",
    slot
  );
  return native === value ? undefined : value;
}
