import {
  captureHistorySelection,
  restoreHistorySelection,
  type HistorySelection
} from "./history-target-caret";

export interface HistoryTarget {
  scope?: string;
  id?: string;
  language?: "ar" | "en";
  label?: string;
  path?: number[];
  inspector?: boolean;
  item?: string;
  parentItem?: string;
  layer?: string;
  codeTab?: string;
  kind?: string;
  selection?: HistorySelection;
}

const panelSelector = ".visual-section-inspector__body, [data-history-surface]";
const languageSelector = "button.localized-language-select[data-history-language]";
const inputSelector = 'input, textarea, select, button, [contenteditable="true"], [role="switch"]';
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function fieldOf(source: Element) {
  const toolbar = source.closest<HTMLElement>("[data-history-for]");
  if (toolbar?.dataset.historyFor)
    return source.ownerDocument.getElementById(toolbar.dataset.historyFor);
  const rich = source.closest(".rich-text-editor-shell, .formatted-text-editor");
  return (
    rich?.querySelector<HTMLElement>('[contenteditable="true"], textarea') ??
    source.closest<HTMLElement>(inputSelector) ??
    source.closest<HTMLElement>("[tabindex]")
  );
}

function kind(field: HTMLElement) {
  return field instanceof HTMLInputElement ? "input-" + field.type : field.tagName;
}

function labelOf(field: HTMLElement) {
  const label = field.closest(".field")?.querySelector(":scope > .field-label-row > label");
  const text =
    label?.textContent ||
    field.getAttribute("aria-label") ||
    field.title ||
    (field instanceof HTMLInputElement && field.labels?.[0]?.textContent) ||
    field.closest("label")?.textContent ||
    (field.tagName === "BUTTON" ? field.textContent : "");
  return text?.trim().slice(0, 96) || undefined;
}

function pathTo(root: Element, field: Element) {
  const path: number[] = [];
  for (let node = field; node !== root && node.parentElement; node = node.parentElement) {
    path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
  }
  return path;
}

function languageSwitch(field?: Element | null) {
  // The alt/caption controls inside a media picker have their own locale.
  // Replacing an asset must never inherit the first nested text switch.
  if (field?.closest(".field")?.classList.contains("media-picker-field")) return;
  return (
    field?.closest(".field")?.querySelector<HTMLButtonElement>(languageSelector) ??
    field
      ?.closest("[data-history-surface]")
      ?.querySelector<HTMLButtonElement>("[data-history-for] " + languageSelector)
  );
}

export function captureHistoryTarget(root: HTMLElement, source: Element): HistoryTarget {
  if (!root.contains(source)) return {};
  const field = fieldOf(source);
  if (!field || !root.contains(field)) return {};
  const inspector = field.closest<HTMLElement>(panelSelector);
  const item = field.closest<HTMLElement>("[data-history-item]");
  const layer = field.closest<HTMLElement>("[data-decoration-layer]");
  const codeTab = field.closest("#custom-code-source-panel")?.getAttribute("aria-labelledby");
  const language =
    languageSwitch(field)?.dataset.historyLanguage ||
    field
      .closest(".media-picker-field")
      ?.querySelector<HTMLElement>(":scope > .media-picker-heading [data-history-language]")
      ?.dataset.historyLanguage ||
    field.lang ||
    /-(ar|en)$/.exec(field.id)?.[1];
  return {
    scope: field.closest<HTMLElement>("[data-history-scope]")?.dataset.historyScope,
    id: field.id || undefined,
    language: language === "ar" || language === "en" ? language : undefined,
    label: labelOf(field),
    inspector: Boolean(inspector),
    item: item?.dataset.historyItem,
    parentItem:
      item?.parentElement?.closest<HTMLElement>("[data-history-item]")?.dataset.historyItem,
    layer: layer?.dataset.decorationLayer,
    codeTab: codeTab ?? undefined,
    kind: kind(field),
    path: pathTo(layer ?? item ?? inspector ?? root, field),
    selection: captureHistorySelection(field)
  };
}

function findField(scope: HTMLElement, target: HistoryTarget) {
  if (target.id) {
    const exact = scope.querySelector<HTMLElement>("#" + CSS.escape(target.id));
    if (exact) return exact;
    // React's generated form IDs can change on remount. Never substitute a
    // neighboring field for a missing explicit ID.
    if (!target.id.startsWith("admin-field-") && !/^_[rR]_[^ ]+_$/.test(target.id)) return null;
  }
  if (!target.path?.length) return null;
  let field: Element | undefined = scope;
  for (const index of target.path) field = field?.children[index];
  if (!(field instanceof HTMLElement) || kind(field) !== target.kind) return null;
  if (target.label && labelOf(field) !== target.label) return null;
  return field;
}

// Figures in a different language may not exist yet. Switch at the shared
// introduction first, then look up the individual image or continuation.
function sharedLanguageSwitch(scope: HTMLElement, target: HistoryTarget) {
  const { language, id } = target;
  if (!language) return;
  if (id?.startsWith("custom-code-"))
    return scope.querySelector<HTMLButtonElement>(languageSelector);
  if (id?.startsWith("article-image-") || id?.startsWith("widget-figure-html-")) {
    return languageSwitch(scope.querySelector("#widget-html-ar,#widget-html-en"));
  }
}

function switchLanguage(
  button: HTMLButtonElement | null | undefined,
  language: HistoryTarget["language"]
) {
  if (!button || !language || button.dataset.historyLanguage === language) return false;
  button.click();
  return true;
}

function openDisclosures(scope: HTMLElement, field: HTMLElement) {
  let changed = false;
  for (let node = field.parentElement; node && node !== scope; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement && !node.open) node.open = true;
    if (!node.hidden || !node.id || !node.parentElement?.hasAttribute("data-history-item"))
      continue;
    const toggle = node.parentElement.querySelector<HTMLButtonElement>(
      ':scope > header > button[type="button"][aria-expanded="false"][aria-controls="' +
        CSS.escape(node.id) +
        '"]'
    );
    if (toggle) {
      toggle.click();
      changed = true;
    }
  }
  return changed;
}

const highlights = new WeakMap<HTMLElement, number>();

function reveal(field: HTMLElement, target: HistoryTarget) {
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
  const panel = field.closest<HTMLElement>(panelSelector + ", .visual-section-list");
  const control = field.querySelector<HTMLElement>(":scope > .visual-section-row__main") ?? field;
  control.focus({ preventScroll: true });
  restoreHistorySelection(field, target.selection);
  const scroller = field.closest<HTMLElement>("[data-history-scroll]");
  // The preview controls the window's scroll position on desktop. Center the
  // inspector independently so it cannot cancel the jump to the edited block.
  const bounds = panel?.getBoundingClientRect();
  if (scroller) {
    const selection = field.ownerDocument.getSelection();
    const range =
      selection?.rangeCount && field.contains(selection.focusNode) ? selection.getRangeAt(0) : null;
    const rect = range?.getBoundingClientRect();
    const top = rect?.height ? rect.top : field.getBoundingClientRect().top;
    scroller.scrollBy({
      behavior,
      top: top - scroller.getBoundingClientRect().top - scroller.clientHeight * 0.4
    });
  } else if (
    panel &&
    bounds &&
    panel.clientHeight &&
    bounds.top >= 0 &&
    bounds.bottom <= window.innerHeight &&
    window.matchMedia("(min-width: 840px)").matches
  ) {
    const rect = field.getBoundingClientRect();
    panel.scrollBy({
      behavior,
      top: rect.top - bounds.top + (rect.height - panel.clientHeight) / 2
    });
  } else {
    field.scrollIntoView({ behavior, block: "center", inline: "nearest" });
  }
  field.setAttribute("data-history-focus", "true");
  window.clearTimeout(highlights.get(field));
  highlights.set(
    field,
    window.setTimeout(() => {
      field.removeAttribute("data-history-focus");
      highlights.delete(field);
    }, 1800)
  );
}

function findItem(panel: HTMLElement, id: string) {
  return panel.querySelector<HTMLElement>('[data-history-item="' + CSS.escape(id) + '"]');
}

function itemAnchor(item: HTMLElement) {
  return item.querySelector<HTMLElement>(
    ':scope > summary, :scope > header > button[type="button"][aria-controls][aria-expanded], input:not([type="hidden"], :disabled), textarea:enabled, select:enabled'
  );
}

// A deletion can remove the original control entirely. Keep focus on the
// containing group, never on the next row that happened to inherit its index.
function removedItemAnchor(panel: HTMLElement, target: HistoryTarget) {
  if (target.kind !== "BUTTON") return null;
  if (target.parentItem) {
    const parent = findItem(panel, target.parentItem);
    return parent && itemAnchor(parent);
  }
  const headings = panel.querySelectorAll<HTMLElement>(
    'section[data-open="true"] > h3 > button[aria-expanded="true"], #popup-benefits-title + button'
  );
  return headings.length === 1 ? headings[0] : null;
}

async function focusTarget(panel: HTMLElement, target: HistoryTarget, field: HTMLElement | null) {
  if (!field) return false;
  if (openDisclosures(panel, field)) await nextFrame();
  if (
    !field.isConnected ||
    !panel.contains(field) ||
    field.closest('[hidden], [aria-hidden="true"], [inert]')
  )
    return false;
  reveal(field, target);
  return true;
}

export async function restoreHistoryTarget(
  root: HTMLElement,
  target: HistoryTarget
): Promise<boolean> {
  const panel =
    target.inspector && !root.hasAttribute?.("data-history-surface")
      ? root.querySelector<HTMLElement>(panelSelector)
      : root;
  if (!panel?.isConnected) return false;
  if (switchLanguage(sharedLanguageSwitch(panel, target), target.language)) await nextFrame();
  if (target.codeTab && /^custom-code-tab-(html|css|javascript)$/.test(target.codeTab)) {
    const tab = panel.querySelector<HTMLButtonElement>(
      "#" + target.codeTab + '[role="tab"][aria-selected="false"]'
    );
    if (tab) {
      tab.click();
      await nextFrame();
    }
  }
  let scope = panel;
  if (target.item) {
    const card = findItem(panel, target.item);
    if (!card) return focusTarget(panel, target, removedItemAnchor(panel, target));
    scope = card;
  }
  if (target.layer) {
    const layer = scope.querySelector<HTMLElement>(
      '[data-decoration-layer="' + CSS.escape(target.layer) + '"]'
    );
    if (!layer) return false;
    scope = layer;
    const opener = layer.querySelector<HTMLButtonElement>(
      ':scope > div > button[type="button"][aria-expanded="false"]'
    );
    if (opener && target.path?.[0] !== 0) {
      opener.click();
      await nextFrame();
    }
  }
  let field = findField(scope, target);
  const { id, language } = target;
  if (!field && language && id?.endsWith("-" + language)) {
    const opposite = id.slice(0, -2) + (language === "ar" ? "en" : "ar");
    const other = scope.querySelector("#" + CSS.escape(opposite));
    if (!switchLanguage(languageSwitch(other), language)) return false;
    await nextFrame();
    field = findField(scope, target);
  } else if (switchLanguage(languageSwitch(field), language)) {
    await nextFrame();
    field = findField(scope, target);
  }
  if (target.item && target.kind === "BUTTON" && (!field || field.matches(":disabled"))) {
    field = itemAnchor(scope);
  }
  return focusTarget(panel, target, field);
}
