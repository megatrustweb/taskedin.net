import sanitizeHtml from "sanitize-html";

import {
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "@taskedin/shared-types-validation";

export const policyRichTextMaximumLength = 100_000;
export const policyTableOfContentsMaximumHeadings = 40;

export type PolicyDocumentHeading = {
  id: string;
  level: 2 | 3;
  label: string;
};

export type PreparedPolicyDocument = {
  html: string;
  headings: PolicyDocumentHeading[];
};

const policyAllowedTags = [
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
];

function safeMailto(value: string): string | null {
  if (value.length > 327 || !/^mailto:[^\s?@]+@[^\s?@]+\.[^\s?@]+$/i.test(value)) {
    return null;
  }
  return value;
}

function safePolicyHref(value: string | undefined): string | null {
  if (!value) return null;
  return (
    sanitizePublicInternalUrl(value) ?? sanitizePublicHttpUrl(value) ?? safeMailto(value.trim())
  );
}

export function sanitizePolicyRichText(input: unknown): string {
  if (typeof input !== "string") return "";

  return sanitizeHtml(input.slice(0, policyRichTextMaximumLength), {
    allowedTags: policyAllowedTags,
    allowedAttributes: {
      a: ["href", "target", "rel"],
      th: ["scope", "colspan", "rowspan"],
      td: ["colspan", "rowspan"]
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    enforceHtmlBoundary: true,
    transformTags: {
      a: (tagName, attributes) => {
        const href = safePolicyHref(attributes.href);
        if (!href) return { tagName, attribs: {} };

        const opensNewWindow = attributes.target === "_blank";
        return {
          tagName,
          attribs: {
            href,
            ...(opensNewWindow ? { target: "_blank", rel: "noopener noreferrer" } : {})
          }
        };
      }
    }
  });
}

function decodeHtmlEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"'
  };

  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const hexadecimal = entity[1]?.toLowerCase() === "x";
      const codePoint = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
        try {
          return String.fromCodePoint(codePoint);
        } catch {
          return match;
        }
      }
      return match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function headingLabel(fragment: string): string {
  return decodeHtmlEntities(fragment.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function safeHeadingPrefix(value: string): string {
  const normalized = value.replace(/[^A-Za-z0-9_-]/g, "-").replace(/-+/g, "-");
  return normalized.replace(/^-|-$/g, "").slice(0, 80) || "policy";
}

export function preparePolicyDocument(
  input: unknown,
  headingPrefix = "policy"
): PreparedPolicyDocument {
  const headings: PolicyDocumentHeading[] = [];
  const prefix = safeHeadingPrefix(headingPrefix);
  const sanitized = sanitizePolicyRichText(input);
  let headingOrder = 0;

  const html = sanitized.replace(
    /<h([23])>([\s\S]*?)<\/h\1>/gi,
    (match, rawLevel: string, fragment: string) => {
      if (headingOrder >= policyTableOfContentsMaximumHeadings) return match;
      const label = headingLabel(fragment);
      if (!label) return match;

      headingOrder += 1;
      const level = Number(rawLevel) as 2 | 3;
      const id = `${prefix}-section-${headingOrder}`;
      headings.push({ id, level, label });
      return `<h${level} id="${id}">${fragment}</h${level}>`;
    }
  );

  return { html, headings };
}
