import { describe, expect, it } from "vitest";

import {
  policyTableOfContentsMaximumHeadings,
  preparePolicyDocument,
  sanitizePolicyRichText
} from "./policy-rich-text.ts";

describe("policy rich-text processing", () => {
  it("keeps the semantic allowlist and strips XSS, styles, authored IDs, and embeds", () => {
    const result = sanitizePolicyRichText(
      '<h2 id="drift" class="hidden">Scope</h2><p style="color:red" onclick="bad()"><strong>Safe</strong><iframe src="https://bad.example"></iframe><script>alert(1)</script></p>'
    );
    expect(result).toBe("<h2>Scope</h2><p><strong>Safe</strong></p>");
  });

  it("keeps safe internal, HTTP(S), and simple mail links while neutralizing unsafe protocols", () => {
    const result = sanitizePolicyRichText(
      '<p><a href="/contact-us">Internal</a><a href="https://example.test" target="_blank">External</a><a href="mailto:legal@example.test">Mail</a><a href="javascript:alert(1)">Bad</a></p>'
    );
    expect(result).toContain('<a href="/contact-us">Internal</a>');
    expect(result).toContain(
      '<a href="https://example.test" target="_blank" rel="noopener noreferrer">External</a>'
    );
    expect(result).toContain('<a href="mailto:legal@example.test">Mail</a>');
    expect(result).toContain("<a>Bad</a>");
    expect(result).not.toContain("javascript:");
  });

  it("generates deterministic order-based IDs and a nested bilingual TOC", () => {
    const input = "<h2>Scope</h2><h3>Scope</h3><h2>الخصوصية &amp; البيانات</h2>";
    const first = preparePolicyDocument(input, "widget_1");
    const second = preparePolicyDocument(input, "widget_1");
    expect(first).toEqual(second);
    expect(first.headings).toEqual([
      { id: "widget_1-section-1", label: "Scope", level: 2 },
      { id: "widget_1-section-2", label: "Scope", level: 3 },
      { id: "widget_1-section-3", label: "الخصوصية & البيانات", level: 2 }
    ]);
    expect(first.html).toContain('<h3 id="widget_1-section-2">Scope</h3>');
  });

  it("preserves semantic tables and caps TOC navigation at forty headings", () => {
    const table =
      '<table><caption>Timing</caption><thead><tr><th scope="col">Stage</th></tr></thead><tbody><tr><td>TBD</td></tr></tbody></table>';
    expect(sanitizePolicyRichText(table)).toBe(table);
    const prepared = preparePolicyDocument(
      Array.from(
        { length: policyTableOfContentsMaximumHeadings + 3 },
        (_, index) => `<h2>Section ${index + 1}</h2>`
      ).join("")
    );
    expect(prepared.headings).toHaveLength(policyTableOfContentsMaximumHeadings);
    expect(prepared.html).toContain("<h2>Section 41</h2>");
  });
});
