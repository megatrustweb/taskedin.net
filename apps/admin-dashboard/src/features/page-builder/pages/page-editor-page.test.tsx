import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { mergePageDirtySources } from "./page-editor-page";

describe("PageEditorPage safety integration", () => {
  it("combines metadata and every composition draft for the header and guard", () => {
    expect(
      mergePageDirtySources(true, [
        { dirty: true, id: "section:one", label: "Hero" },
        { dirty: true, id: "section:two", label: "Pricing" }
      ])
    ).toEqual([
      { dirty: true, id: "metadata", label: "Page details" },
      { dirty: true, id: "section:one", label: "Hero" },
      { dirty: true, id: "section:two", label: "Pricing" }
    ]);
  });

  it("uses the shared guard and removes its legacy unload listener", () => {
    const source = readFileSync(new URL("./page-editor-page.tsx", import.meta.url), "utf8");
    expect(source).toContain("useEditorNavigationGuard");
    expect(source).toContain("UnsavedChangesDialog");
    expect(source).not.toContain('addEventListener("beforeunload"');
  });
});
