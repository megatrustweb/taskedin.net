import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("StaffPage integration", () => {
  it("owns the paginated API, global controls, canonical dialog, and lifecycle confirmations", () => {
    const source = readFileSync(new URL("./staff-page.tsx", import.meta.url), "utf8");

    expect(source).toContain(".listStaff({");
    expect(source).toContain("<StaffFilters");
    expect(source).toContain("<StaffTable");
    expect(source).toContain("<StaffDialog");
    expect(source).toContain("<ConfirmationDialog");
    expect(source).not.toContain("roleKeys");
  });
});
