import { describe, expect, it } from "vitest";

import { articleParagraph, siteSummary } from "./editorial-copy.ts";

describe("editorial defaults", () => {
  it("keeps an independent public summary in each language", () => {
    expect(siteSummary.ar).toContain("تاسكدين");
    expect(siteSummary.en).toContain("Taskedin");
    expect(JSON.stringify(siteSummary)).not.toMatch(/TBD|placeholder|تجريبي/iu);
  });

  it("includes article excerpts as plain text in both languages", () => {
    expect(articleParagraph("فوائد <التنظيم>")).toBe("<p>فوائد &lt;التنظيم&gt;</p>");
    expect(articleParagraph("Design & <script>")).toBe("<p>Design &amp; &lt;script&gt;</p>");
  });
});
