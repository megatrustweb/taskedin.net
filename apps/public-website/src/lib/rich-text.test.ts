import { describe, expect, it } from "vitest";
import { plainTextFromHtml, sanitizeHtml } from "./rich-text";

describe("sanitizeHtml", () => {
  it("removes scripts, event handlers, and javascript URLs", () => {
    const sanitized = sanitizeHtml(
      '<p onclick="alert(1)">Safe</p><a href="javascript:alert(1)">bad</a><script>alert(1)</script>'
    );

    expect(sanitized).toContain("<p>Safe</p>");
    expect(sanitized).not.toContain("onclick");
    expect(sanitized).not.toContain("javascript:");
    expect(sanitized).not.toContain("<script>");
  });

  it("converts sanitized rich text into readable structured-data text", () => {
    expect(plainTextFromHtml("<p>One &amp; two</p><ul><li>Three</li></ul>")).toBe(
      "One & two Three"
    );
  });
});
