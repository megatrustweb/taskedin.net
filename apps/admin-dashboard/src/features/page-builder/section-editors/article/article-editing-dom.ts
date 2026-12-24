import {
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "@taskedin/shared-types-validation";

// Mirror the server's article policy. All media stays in the structured figure picker.
const elements = new Set([
  "h2",
  "h3",
  "p",
  "strong",
  "em",
  "u",
  "ul",
  "ol",
  "li",
  "a",
  "blockquote",
  "table",
  "caption",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "br"
]);
const ignored = new Set([
  "script",
  "style",
  "template",
  "noscript",
  "object",
  "iframe",
  "svg",
  "math",
  "head",
  "textarea",
  "select",
  "button"
]);
const aliases = new Map([
  ["b", "strong"],
  ["i", "em"],
  ["div", "p"]
]);

export function articleLink(input: string) {
  const value = input.trim();
  return (
    sanitizePublicInternalUrl(value) ??
    sanitizePublicHttpUrl(value) ??
    (value.length <= 327 && /^mailto:[^\s?@]+@[^\s?@]+\.[^\s?@]+$/i.test(value) ? value : null)
  );
}

function copyText(source: Node, output: Node, depth = 0) {
  for (const node of source.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      output.appendChild(document.createTextNode(node.textContent ?? ""));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const element = node as Element;
    const tag = aliases.get(element.localName) ?? element.localName;
    if (ignored.has(tag)) continue;
    if (depth >= 64) {
      output.appendChild(document.createTextNode(element.textContent ?? ""));
      continue;
    }
    const href = tag === "a" && articleLink(element.getAttribute("href") ?? "");
    // Browser editing emits div wrappers and b/i. Do not nest paragraphs
    // around blocks or import arbitrary clipboard classes and attributes.
    if (
      !elements.has(tag) ||
      (tag === "a" && !href) ||
      (tag === "p" && element.querySelector("p,div,h2,h3,ul,ol,blockquote,table"))
    ) {
      copyText(element, output, depth + 1);
      continue;
    }
    const clean = document.createElement(tag);
    if (href) {
      clean.setAttribute("href", href);
      if (element.getAttribute("target") === "_blank") {
        clean.setAttribute("target", "_blank");
        clean.setAttribute("rel", "noopener noreferrer");
      }
    }
    if (tag === "td" || tag === "th") {
      for (const name of ["colspan", "rowspan"]) {
        const span = element.getAttribute(name);
        if (span && /^\d{1,5}$/.test(span)) clean.setAttribute(name, span);
      }
      const scope = element.getAttribute("scope");
      if (tag === "th" && scope && /^(col|row|colgroup|rowgroup)$/.test(scope))
        clean.setAttribute("scope", scope);
    }
    copyText(element, clean, depth + 1);
    output.appendChild(clean);
  }
}

export function readArticleFragment(source: string) {
  // Parse only into inert template contents. No source node is ever mounted.
  const template = document.createElement("template");
  template.innerHTML = source;
  const clean = document.createDocumentFragment();
  copyText(template.content, clean);
  return clean;
}

export function articleMarkup(source: Node) {
  const clean = document.createElement("div");
  copyText(source, clean);
  return clean.innerHTML === "<br>" ? "" : clean.innerHTML;
}

export function currentArticleRange(root: HTMLElement) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  return root.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
}

export function restoreArticleRange(root: HTMLElement, saved: Range | null) {
  root.focus({ preventScroll: true });
  const selection = window.getSelection();
  if (!selection) return;
  let range = saved;
  if (!range || !root.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

export function selectionElement(range: Range) {
  const node = range.startContainer;
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
}

// Clone each side of the caret instead of slicing tags or encoded entities.
// Keep the same atomic-block behavior as the source editor for lists and tables.
export function splitVisualArticle(root: HTMLElement, selected: Range): readonly [string, string] {
  const point = selected.cloneRange();
  point.collapse(true);
  const block = selectionElement(point)?.closest("h2,h3,table,ol,ul,blockquote");
  if (block && root.contains(block)) {
    let outer = block;
    while (outer.parentElement && outer.parentElement !== root) outer = outer.parentElement;
    // A caret at the beginning of a heading or list inserts above it.
    // A caret within a compound block keeps the whole block together.
    const prefix = document.createRange();
    prefix.selectNodeContents(outer);
    prefix.setEnd(point.startContainer, point.startOffset);
    if (!prefix.toString().length) point.setStartBefore(outer);
    else point.setStartAfter(outer);
  }
  const before = document.createRange();
  before.selectNodeContents(root);
  before.setEnd(point.startContainer, point.startOffset);
  const after = document.createRange();
  after.selectNodeContents(root);
  after.setStart(point.startContainer, point.startOffset);
  const part = (range: Range) => {
    const content = range.cloneContents();
    return content.textContent || content.querySelector("table,br") ? articleMarkup(content) : "";
  };
  return [part(before), part(after)];
}
