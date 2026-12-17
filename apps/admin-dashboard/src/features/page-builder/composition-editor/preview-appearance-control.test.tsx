import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  PreviewToolbarControls,
  nextPreviewAppearanceIndex,
  resolvePreviewColorScheme,
  type PreviewAppearanceMessages
} from "./preview-appearance-control";

const messages: PreviewAppearanceMessages = {
  menuLabel: "Preview appearance",
  optionLabels: {
    admin: "Follow Admin",
    light: "Light",
    dark: "Dark"
  },
  triggerLabel: (selectionLabel) =>
    `Current preview appearance: ${selectionLabel}. Choose preview mode`
};

describe("preview appearance control", () => {
  it("follows every Admin preference until an explicit preview override is selected", () => {
    expect(resolvePreviewColorScheme("admin", "light")).toBe("light");
    expect(resolvePreviewColorScheme("admin", "dark")).toBe("dark");
    expect(resolvePreviewColorScheme("admin", "system")).toBe("system");
    expect(resolvePreviewColorScheme("dark", "light")).toBe("dark");
    expect(resolvePreviewColorScheme("dark", "system")).toBe("dark");
    expect(resolvePreviewColorScheme("admin", "light")).toBe("light");
  });

  it("renders Language, Appearance, then remaining preview controls with radio-menu semantics", () => {
    const markup = renderToStaticMarkup(
      <PreviewToolbarControls
        appearanceMessages={messages}
        appearanceSelection="admin"
        languageLabel="Preview in Arabic"
        onAppearanceSelectionChange={vi.fn()}
        onLanguageToggle={vi.fn()}
      >
        <span data-zoom-controls="" />
      </PreviewToolbarControls>
    );

    const languageIndex = markup.indexOf("visual-preview-language-toggle");
    const appearanceIndex = markup.indexOf("data-preview-appearance-trigger");
    const zoomIndex = markup.indexOf("data-zoom-controls");
    expect(languageIndex).toBeGreaterThan(-1);
    expect(appearanceIndex).toBeGreaterThan(languageIndex);
    expect(zoomIndex).toBeGreaterThan(appearanceIndex);
    expect(markup).toContain('aria-haspopup="menu"');
    expect(markup).toContain('role="menu"');
    expect(markup.match(/role="menuitemradio"/g)).toHaveLength(3);
    expect(markup).toContain('data-preview-appearance-option="admin"');
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(markup).toContain("Follow Admin");
    expect(markup).toContain("Light");
    expect(markup).toContain("Dark");
  });

  it("wraps arrow navigation and supports menu boundaries", () => {
    expect(nextPreviewAppearanceIndex(0, "ArrowDown", 3)).toBe(1);
    expect(nextPreviewAppearanceIndex(2, "ArrowDown", 3)).toBe(0);
    expect(nextPreviewAppearanceIndex(0, "ArrowUp", 3)).toBe(2);
    expect(nextPreviewAppearanceIndex(1, "Home", 3)).toBe(0);
    expect(nextPreviewAppearanceIndex(1, "End", 3)).toBe(2);
    expect(nextPreviewAppearanceIndex(1, "Tab", 3)).toBe(1);
  });
});
