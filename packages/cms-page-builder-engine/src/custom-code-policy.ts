import sanitizeHtml from "sanitize-html";

import {
  CUSTOM_CODE_FIELD_MAX_BYTES,
  type CustomCodeWrite
} from "@taskedin/shared-types-validation";

import { containsDynamicImport } from "./custom-code-javascript-policy.ts";

export type CustomCodePolicyField =
  | "contentAr.html"
  | "contentEn.html"
  | "config.css"
  | "config.javascript";

export interface CustomCodePolicyIssue {
  code: "CUSTOM_CODE_HTML_UNSAFE" | "CUSTOM_CODE_CSS_UNSAFE" | "CUSTOM_CODE_JAVASCRIPT_UNSAFE";
  field: CustomCodePolicyField;
  message: string;
}

export type CustomCodePolicyResult =
  | { success: true; data: CustomCodeWrite }
  | { success: false; issues: CustomCodePolicyIssue[] };

const forbiddenTags = new Set([
  "script",
  "style",
  "link",
  "meta",
  "base",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "portal",
  "form",
  "input",
  "textarea",
  "select",
  "option",
  "optgroup",
  "datalist",
  "svg",
  "math"
]);

const forbiddenAttributes = new Set([
  "contenteditable",
  "srcdoc",
  "target",
  "download",
  "action",
  "formaction"
]);

const urlAttributes = new Set([
  "href",
  "src",
  "srcset",
  "poster",
  "ping",
  "cite",
  "background",
  "longdesc",
  "manifest",
  "usemap",
  "xlink:href"
]);

export class CustomCodePolicyError extends Error {
  constructor(readonly issues: CustomCodePolicyIssue[]) {
    super("Custom code contains forbidden HTML or CSS.");
    this.name = "CustomCodePolicyError";
  }
}

export function validateCustomCodePolicy(source: CustomCodeWrite): CustomCodePolicyResult {
  const issues: CustomCodePolicyIssue[] = [];
  if (!isHtmlSafe(source.contentAr.html)) issues.push(htmlIssue("contentAr.html"));
  if (!isHtmlSafe(source.contentEn.html)) issues.push(htmlIssue("contentEn.html"));
  if (!isCssSafe(source.config.css)) {
    issues.push({
      code: "CUSTOM_CODE_CSS_UNSAFE",
      field: "config.css",
      message: "CSS contains a forbidden fetch or executable construct."
    });
  }
  if (containsDynamicImport(source.config.javascript)) {
    issues.push({
      code: "CUSTOM_CODE_JAVASCRIPT_UNSAFE",
      field: "config.javascript",
      message: "JavaScript cannot load external modules."
    });
  }
  return issues.length > 0 ? { success: false, issues } : { success: true, data: source };
}

export function assertCustomCodePolicy(source: CustomCodeWrite): void {
  const result = validateCustomCodePolicy(source);
  if (!result.success) throw new CustomCodePolicyError(result.issues);
}

export function sanitizeCustomCodeHtmlForRender(html: string): string {
  return isHtmlSafe(html) ? html : "";
}

export function sanitizeCustomCodeCssForRender(css: string): string {
  return isCssSafe(css) ? css : "";
}

export function hasMeaningfulCustomCodeHtml(html: string): boolean {
  const text = sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
    nonTextTags: ["script", "style", "textarea", "option"]
  })
    .replace(/[\s\u00a0\u200b\ufeff]+/gu, "")
    .trim();
  if (text.length > 0) return true;

  return /<(?:audio|canvas|hr|img|meter|picture|progress|video)\b/i.test(html);
}

function htmlIssue(field: "contentAr.html" | "contentEn.html"): CustomCodePolicyIssue {
  return {
    code: "CUSTOM_CODE_HTML_UNSAFE",
    field,
    message: "HTML contains a forbidden element, attribute, or URL."
  };
}

function isHtmlSafe(html: string): boolean {
  if (hasDuplicateAttributes(html)) return false;
  let safe = true;
  try {
    sanitizeHtml(html, {
      allowedTags: false,
      allowedAttributes: false,
      allowVulnerableTags: true,
      enforceHtmlBoundary: true,
      parser: { lowerCaseAttributeNames: true, lowerCaseTags: true },
      transformTags: {
        "*": (tagName, attribs) => {
          if (forbiddenTags.has(tagName.toLowerCase())) safe = false;
          for (const [rawName, value] of Object.entries(attribs)) {
            const name = rawName.toLowerCase();
            if (
              name.startsWith("on") ||
              forbiddenAttributes.has(name) ||
              (name === "style" && !isCssSafe(value)) ||
              (urlAttributes.has(name) && !isSafeHtmlUrl(tagName, name, value))
            ) {
              safe = false;
            }
          }
          return { tagName, attribs };
        }
      }
    });
  } catch {
    return false;
  }
  return safe;
}

function isSafeHtmlUrl(tagName: string, attribute: string, rawValue: string): boolean {
  const value = decodeHtmlEntities(rawValue).trim();
  const compact = [...value]
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint > 0x20 && codePoint !== 0x7f;
    })
    .join("")
    .toLowerCase();
  if (attribute === "href") return /^#[^\s<>]*$/.test(value);
  if (attribute === "src" && tagName.toLowerCase() === "img") {
    return isRasterDataUrl(compact);
  }
  return false;
}

function isRasterDataUrl(value: string): boolean {
  return (
    value.length <= CUSTOM_CODE_FIELD_MAX_BYTES &&
    /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)
  );
}

function isCssSafe(css: string): boolean {
  const decoded = decodeCssEscapes(css);
  const inspected = decoded.replace(/\/\*[\s\S]*?\*\//g, "").toLowerCase();
  if (
    inspected.includes("</style") ||
    /@\s*(?:import|namespace|document)\b/.test(inspected) ||
    /(?:expression|image-set|-webkit-image-set)\s*\(/.test(inspected) ||
    /(?:^|[;{\s])(?:behavior|-moz-binding)\s*:/.test(inspected) ||
    /(?:java|vb)script\s*:/.test(inspected)
  ) {
    return false;
  }

  let invalidUrl = false;
  const withoutUrls = inspected.replace(/url\s*\(\s*([^)]*?)\s*\)/g, (_match, raw: string) => {
    const value = stripCssString(raw.trim());
    if (!/^#[^\s<>]*$/.test(value) && !isRasterDataUrl(value)) invalidUrl = true;
    return "";
  });
  return !invalidUrl && !/url\s*\(/.test(withoutUrls);
}

function stripCssString(value: string): string {
  const first = value[0];
  return (first === '"' || first === "'") && value.at(-1) === first ? value.slice(1, -1) : value;
}

function decodeCssEscapes(value: string): string {
  return value.replace(
    /\\(?:([0-9a-f]{1,6})(?:\r\n|[\t\n\f\r ])?|([^\r\n\f0-9a-f]))/gi,
    (match, hexadecimal: string | undefined, escaped: string | undefined) => {
      if (hexadecimal) {
        const codePoint = Number.parseInt(hexadecimal, 16);
        return codePoint === 0 || codePoint > 0x10ffff ? "�" : String.fromCodePoint(codePoint);
      }
      return escaped ?? match;
    }
  );
}

function hasDuplicateAttributes(html: string): boolean {
  for (const body of openingTagBodies(html)) {
    const tag = /^\s*[^\s/>]+/.exec(body);
    if (!tag) continue;
    const names = new Set<string>();
    const attributes = body.slice(tag[0].length);
    const pattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(attributes))) {
      const name = match[1]!.toLowerCase();
      if (names.has(name)) return true;
      names.add(name);
    }
  }
  return false;
}

function openingTagBodies(html: string): string[] {
  const bodies: string[] = [];
  for (let start = 0; start < html.length; start += 1) {
    if (html[start] !== "<" || !/[A-Za-z]/.test(html[start + 1] ?? "")) continue;
    let quote = "";
    for (let cursor = start + 1; cursor < html.length; cursor += 1) {
      const character = html[cursor]!;
      if (quote) {
        if (character === quote) quote = "";
      } else if (character === '"' || character === "'") {
        quote = character;
      } else if (character === ">") {
        bodies.push(html.slice(start + 1, cursor));
        start = cursor;
        break;
      }
    }
  }
  return bodies;
}

function decodeHtmlEntities(value: string): string {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
}
