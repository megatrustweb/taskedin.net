import { describe, expect, it } from "vitest";
import { prepareBlogDocument, sanitizeBlogRichText } from "./index.ts";

describe("blog article rich text", () => {
  it("retains semantic formatting and neutralizes inline images, embeds, styles and unsafe links", () => {
    const semantic =
      "<blockquote><ol><li><strong>أ</strong> <em>Article</em></li></ol></blockquote>" +
      '<table><tbody><tr><td colspan="2"><u>Cell</u></td></tr></tbody></table>';
    const cleaned = sanitizeBlogRichText(
      semantic +
        '<p style="display:none"><img src="/uploads/file.png"><script>alert(1)</script>' +
        '<a href="//example.test">Link</a><iframe src="https://example.test"></iframe>' +
        '<a href="javascript:alert(1)">Unsafe</a><a href="/blogs">Blogs</a></p>'
    );
    expect(cleaned).toBe(semantic + '<p><a>Link</a><a>Unsafe</a><a href="/blogs">Blogs</a></p>');
    expect(sanitizeBlogRichText(cleaned)).toBe(cleaned);
    expect(sanitizeBlogRichText({ html: "value" })).toBe("");
  });

  it("assigns stable heading ids across independent text segments", () => {
    const html = '<h2 id="untrusted">العمل &amp; الفريق</h2><h3>Details</h3>';
    expect(prepareBlogDocument(html).headings).toEqual([
      { id: "blog-section-1", label: "العمل & الفريق", level: 2 },
      { id: "blog-section-2", label: "Details", level: 3 }
    ]);
    expect(prepareBlogDocument(html, "blog-figure-1").html).toContain(
      '<h3 id="blog-figure-1-section-2">Details</h3>'
    );
  });
});
