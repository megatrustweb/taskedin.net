import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("popup editor scoped styles", () => {
  it("uses logical properties and responsive tab/panel layouts", () => {
    const css = readFileSync(new URL("./popup-editor.module.css", import.meta.url), "utf8");
    const sharedSafetyCss = readFileSync(
      new URL("../editor-safety/editor-safety.module.css", import.meta.url),
      "utf8"
    );
    expect(css).toMatch(/min-inline-size|padding-inline|margin-inline/);
    expect(css).toContain("@media (max-width: 839px)");
    expect(css).toContain("@media (min-width: 840px)");
    expect(css).not.toMatch(/margin-left|margin-right|padding-left|padding-right/);
    expect(css).toMatch(/min-block-size:\s*44px/);
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("position: sticky");
    expect(css).toContain("flex-wrap: wrap");
    expect(css).toContain(".globalSettingsBody");
    expect(css).not.toContain(".errorSummary");
    expect(sharedSafetyCss).toContain(".summary");
    expect(css).toContain(".headerTitle");
  });
});
