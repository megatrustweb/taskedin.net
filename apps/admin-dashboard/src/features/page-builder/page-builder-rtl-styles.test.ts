import { describe, expect, it } from "vitest";
import { readAdminStyles } from "../../test/read-admin-styles";

describe("Page Builder RTL structure", () => {
  it("uses logical borders and inherited grid direction for the composition sidebar", () => {
    const css = readAdminStyles();
    const sidebarRules = css.match(/\.visual-editor-sidebar\s*\{[^}]*\}/g)?.join("\n") ?? "";

    expect(sidebarRules).toContain("border-inline-start");
    expect(sidebarRules).not.toMatch(/border-(left|right)/);
    expect(css).toMatch(/\.page-visual-editor__workspace\s*\{[^}]*display:\s*grid/);
  });
});
