import { describe, expect, it } from "vitest";

import { templateKeyFromName } from "./template-key";

describe("templateKeyFromName", () => {
  it("creates an editable snake-case stable key from the English name", () => {
    expect(templateKeyFromName("About Template")).toBe("about_template");
    expect(templateKeyFromName("  Résumé & News  ")).toBe("resume_news");
  });
});
