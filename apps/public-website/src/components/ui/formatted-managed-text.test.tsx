import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FormattedManagedText, parseFormattedTextBlocks } from "./formatted-managed-text";

describe("FormattedManagedText", () => {
  it("turns authored newlines and list markers into semantic blocks", () => {
    expect(parseFormattedTextBlocks("First line\nSecond line\n\n- One\n- Two\n1. Three")).toEqual([
      { kind: "paragraph", text: "First line" },
      { kind: "paragraph", text: "Second line" },
      { kind: "unordered-list", items: ["One", "Two"] },
      { kind: "ordered-list", items: ["Three"] }
    ]);
  });

  it("renders allowlisted decorations and safe links without raw HTML", () => {
    const markup = renderToStaticMarkup(
      <FormattedManagedText
        text={"**Bold** *italic* __underlined__ [safe](/about) [unsafe](javascript:alert)"}
      />
    );

    expect(markup).toContain("<strong>Bold</strong>");
    expect(markup).toContain("<em>italic</em>");
    expect(markup).toContain("<u>underlined</u>");
    expect(markup).toContain('<a href="/about">safe</a>');
    expect(markup).toContain("unsafe");
    expect(markup).not.toContain("javascript:");
    expect(markup).not.toContain("dangerouslySetInnerHTML");
  });

  it("keeps Taskedin managed rotation available inside formatted descriptions", () => {
    const markup = renderToStaticMarkup(
      <FormattedManagedText text={"Build **[clearer / smarter]** **[plans / tasks]** today."} />
    );

    expect(markup).toContain("Build");
    expect(markup).toContain("<strong>");
    expect(markup).toContain("clearer");
    expect(markup).toContain("plans");
    expect(markup).toContain("today.");
    expect(markup).not.toContain("smarter");
    expect(markup).not.toContain("tasks");
  });
});
