import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("PopupsPage localization orchestration", () => {
  it("uses operation-safe errors, localized confirmations, and Arabic-capable plurals", () => {
    const source = readFileSync(new URL("./popups-page.tsx", import.meta.url), "utf8");

    expect(source).toContain("localizeAdminError");
    expect(source).toContain("<PopupDeleteDialog");
    expect(source).not.toContain("window.confirm(");
    expect(source).toContain('plural("popups.feedback.updatedCount"');
    expect(source).toContain('plural("popups.feedback.failedCount"');
    expect(source).not.toContain("reason.message");
  });
});
