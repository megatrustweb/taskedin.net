import type { AdminTranslator } from "../../../../i18n/translator";
import { currentArticleRange, readArticleFragment, selectionElement } from "./article-editing-dom";

export const formats = {
  paragraph: ["formatBlock", "p"],
  heading: ["formatBlock", "h2"],
  subheading: ["formatBlock", "h3"],
  bold: ["bold", "strong,b"],
  italic: ["italic", "em,i"],
  underline: ["underline", "u"],
  bulletedList: ["insertUnorderedList", "ul"],
  numberedList: ["insertOrderedList", "ol"],
  note: ["formatBlock", "blockquote"],
  link: ["createLink", "a[href]"],
  accessibleTable: ["insertHTML", "table"],
  removeFormat: ["removeFormat", ""]
} as const;

export type ArticleFormat = keyof typeof formats;

export function activeFormats(root: HTMLElement) {
  const range = currentArticleRange(root);
  const anchor = range && selectionElement(range);
  return (Object.keys(formats) as ArticleFormat[]).filter((key) => {
    const selector = formats[key][1];
    const element = selector && anchor?.closest(selector);
    return Boolean(element && root.contains(element));
  });
}

// Native editing commands keep the browser's undo transaction and caret.
// Only known commands and locally constructed or filtered markup reach this boundary.
function edit(command: string, value?: string) {
  if (typeof document.execCommand !== "function") return false;
  return document.execCommand(command, false, value);
}

export function applyFormat(root: HTMLElement, format: ArticleFormat, t: AdminTranslator["t"]) {
  const [command, selector] = formats[format];
  if (command === "formatBlock") {
    return edit(command, activeFormats(root).includes(format) ? "p" : selector);
  }
  if (format === "accessibleTable") {
    const table = document.createElement("table");
    table.createCaption().textContent = t("common.editor.tableCaption");
    const header = document.createElement("th");
    header.scope = "col";
    header.textContent = t("common.editor.tableHeader");
    table.createTHead().insertRow().append(header);
    table.createTBody().insertRow().insertCell().textContent =
      currentArticleRange(root)?.toString() || t("common.editor.fallback.text");
    return edit("insertHTML", table.outerHTML + "<p><br></p>");
  }
  return edit(command);
}

export function linkAtSelection(root: HTMLElement) {
  const range = currentArticleRange(root);
  const link = range && selectionElement(range)?.closest("a");
  return link && root.contains(link) ? link : null;
}

export function changeLink(root: HTMLElement, href: string | null) {
  const range = currentArticleRange(root);
  if (!range) return false;
  const link = linkAtSelection(root);
  if (link) {
    const selection = window.getSelection();
    selection?.selectAllChildren(link);
  }
  if (!href) return edit("unlink");
  if (!link && range.collapsed) {
    const anchor = document.createElement("a");
    anchor.setAttribute("href", href);
    anchor.textContent = href;
    return edit("insertHTML", anchor.outerHTML);
  }
  return edit("createLink", href);
}

export function pasteArticle(data: DataTransfer) {
  const html = data.getData("text/html");
  if (html) {
    const clean = document.createElement("div");
    clean.append(readArticleFragment(html));
    if (clean.textContent?.trim()) return edit("insertHTML", clean.innerHTML);
  }
  const text = data.getData("text/plain");
  return !text || edit("insertText", text);
}
