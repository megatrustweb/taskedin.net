import { describe, expect, it } from "vitest";

import {
  CustomCodePolicyError,
  assertCustomCodePolicy,
  hasMeaningfulCustomCodeHtml,
  sanitizeCustomCodeCssForRender,
  sanitizeCustomCodeHtmlForRender,
  validateCustomCodePolicy
} from "./custom-code-policy.ts";
import type { CustomCodeWrite } from "@taskedin/shared-types-validation";

function source(
  overrides: {
    htmlAr?: string;
    htmlEn?: string;
    css?: string;
    javascript?: string;
  } = {}
): CustomCodeWrite {
  return {
    contentAr: {
      version: 1,
      html: overrides.htmlAr ?? '<section class="card"><h2>مرحبًا</h2></section>',
      frameTitle: "محتوى مخصص"
    },
    contentEn: {
      version: 1,
      html: overrides.htmlEn ?? '<section class="card"><h2>Hello</h2></section>',
      frameTitle: "Custom content"
    },
    config: {
      version: 1,
      css: overrides.css ?? ".card { color: rebeccapurple; }",
      javascript: overrides.javascript ?? "document.body.dataset.ready = 'true';",
      javascriptEnabled: false,
      frame: {
        layout: "contained",
        minHeight: 160,
        fallbackHeight: 480,
        maxHeight: 2400
      }
    }
  };
}

function expectRejected(input: CustomCodeWrite, field: string) {
  const result = validateCustomCodePolicy(input);
  expect(result.success).toBe(false);
  if (result.success) throw new Error("Expected custom-code policy rejection.");
  expect(result.issues.map((issue) => issue.field)).toContain(field);
  expect(result.issues.every((issue) => !issue.message.includes("<"))).toBe(true);
}

describe("custom-code HTML policy", () => {
  it.each([
    ["plain whitespace", "   ", false],
    ["empty markup", "<p> &nbsp; </p><!-- empty -->", false],
    ["zero-width markup", "<div>\u200b</div>", false],
    ["text", "<p>Hello</p>", true],
    ["rendered media", '<img alt="Pixel" src="data:image/png;base64,AA==">', true],
    ["rendered separator", "<hr>", true]
  ])("classifies %s for publication", (_label, html, expected) => {
    expect(hasMeaningfulCustomCodeHtml(html)).toBe(expected);
  });

  it("accepts semantic bilingual fragments without rewriting valid author input", () => {
    const html = [
      '<section id="features" class="cards" data-kind="custom" aria-label="Features">',
      '<h2 style="color: var(--taskedin-primary)">عنوان</h2>',
      '<table><caption>Details</caption><tbody><tr><th scope="row">A</th><td>B</td></tr></tbody></table>',
      '<a href="#features">Jump</a>',
      '<img alt="Pixel" width="1" height="1" src="data:image/png;base64,AA==">',
      "</section>"
    ].join("");
    const input = source({ htmlAr: html, htmlEn: html });

    expect(validateCustomCodePolicy(input)).toEqual({ success: true, data: input });
    expect(sanitizeCustomCodeHtmlForRender(html)).toBe(html);
  });

  it.each([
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
  ])("rejects the forbidden <%s> element regardless of case", (tag) => {
    const mixedCase = tag
      .split("")
      .map((character, index) => (index % 2 ? character.toUpperCase() : character))
      .join("");
    expectRejected(source({ htmlAr: `<${mixedCase}>unsafe</${mixedCase}>` }), "contentAr.html");
  });

  it.each([
    '<div OnClick="alert(1)">x</div>',
    '<div contenteditable="false">x</div>',
    '<div srcdoc="&lt;script&gt;bad()&lt;/script&gt;">x</div>',
    '<a href="#ok" target="_blank">x</a>',
    '<a href="#ok" download>x</a>',
    '<button formaction="/submit">x</button>',
    '<div action="/submit">x</div>'
  ])("rejects forbidden attributes: %s", (htmlAr) => {
    expectRejected(source({ htmlAr }), "contentAr.html");
  });

  it.each([
    '<a href="java&#x73;cript:alert(1)">x</a>',
    '<a href="vb&#115;cript:alert(1)">x</a>',
    '<a href=" java\nscript:alert(1)">x</a>',
    '<a href="https://example.test">x</a>',
    '<a href="//example.test">x</a>',
    '<a href="/internal">x</a>',
    '<img src="https://example.test/pixel.png">',
    '<img src="file:///tmp/pixel.png">',
    '<img src="custom:pixel">',
    '<img src="data:image/svg+xml;base64,PHN2Zz4=">',
    '<img srcset="data:image/png;base64,AA== 1x">',
    '<a ping="https://example.test">x</a>',
    '<a href="#safe" href="javascript:alert(1)">x</a>'
  ])("rejects navigation, resource, encoded-scheme, or duplicate-attribute input: %s", (htmlAr) => {
    expectRejected(source({ htmlAr }), "contentAr.html");
  });

  it("returns safe structured issues and the throwing adapter exposes no source", () => {
    const input = source({ htmlEn: '<img src="https://secret.example/token-value">' });
    const result = validateCustomCodePolicy(input);

    expect(result.success).toBe(false);
    if (result.success) throw new Error("Expected custom-code policy rejection.");
    expect(result.issues).toEqual([
      {
        code: "CUSTOM_CODE_HTML_UNSAFE",
        field: "contentEn.html",
        message: "HTML contains a forbidden element, attribute, or URL."
      }
    ]);
    expect(() => assertCustomCodePolicy(input)).toThrow(CustomCodePolicyError);
    try {
      assertCustomCodePolicy(input);
    } catch (error) {
      expect(String(error)).not.toContain("secret.example");
      expect(String(error)).not.toContain("token-value");
    }
    expect(sanitizeCustomCodeHtmlForRender(input.contentEn.html)).toBe("");
  });
});

describe("custom-code CSS policy", () => {
  it("accepts local styling, fragment references, and bounded raster data images unchanged", () => {
    const css = [
      ".card { color: #71509c; background-image: url(data:image/webp;base64,AA==); }",
      '.icon { mask-image: url("#local-mask"); }',
      "@media (min-width: 40rem) { .card { display: grid; } }"
    ].join("\n");
    const input = source({ css });

    expect(validateCustomCodePolicy(input)).toEqual({ success: true, data: input });
    expect(sanitizeCustomCodeCssForRender(css)).toBe(css);
  });

  it.each([
    '@IMPORT url("https://example.test/theme.css");',
    '@im/**/port "https://example.test/theme.css";',
    '.x { background: url("https://example.test/pixel.png"); }',
    ".x { background: url(//example.test/pixel.png); }",
    ".x { background: url(/pixel.png); }",
    ".x { background: u\\72l(https://example.test/pixel.png); }",
    ".x { background: url(j\\61vascript:alert(1)); }",
    ".x { width: expression(alert(1)); }",
    ".x { be\\68 avior: url(#default#VML); }",
    ".x { -moz-binding: url(data:text/xml,bad); }",
    '.x { background: image-set("https://example.test/a.png" 1x); }',
    ".x { background: url(data:image/svg+xml;base64,PHN2Zz4=); }",
    "</style><script>alert(1)</script>"
  ])("rejects fetch, executable, escaped, or raw-text CSS: %s", (css) => {
    expectRejected(source({ css }), "config.css");
    expect(sanitizeCustomCodeCssForRender(css)).toBe("");
  });

  it("applies the CSS scanner to inline style attributes", () => {
    expectRejected(
      source({ htmlAr: '<div style="background:u\\72l(https://example.test/a.png)">x</div>' }),
      "contentAr.html"
    );
  });
});

describe("custom-code JavaScript policy", () => {
  it.each([
    'import("/__custom-code-sentinel/module")',
    'import /* network */ ("/module.js")',
    'const load = async () => await import("/module.js");'
  ])("rejects dynamic module loading: %s", (javascript) => {
    expectRejected(source({ javascript }), "config.javascript");
  });

  it("does not confuse import text in strings, comments, or identifiers with dynamic loading", () => {
    const javascript = [
      `const label = "import('not-code')";`,
      "// import('/comment.js')",
      "/* import('/block-comment.js') */",
      "const important = true;",
      "document.body.dataset.ready = String(important);"
    ].join("\n");
    const input = source({ javascript });

    expect(validateCustomCodePolicy(input)).toEqual({ success: true, data: input });
  });
});
