import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("RolesPage detail loading", () => {
  it("clears stale role details and exposes failures to read-only deep links", () => {
    const source = readFileSync(new URL("./roles-page.tsx", import.meta.url), "utf8");
    const detailFetch = source.slice(
      source.indexOf("const listed = roles.find"),
      source.indexOf("return () =>", source.indexOf("const listed = roles.find"))
    );
    const listedFastPath = detailFetch.slice(
      detailFetch.indexOf("if (listed)"),
      detailFetch.indexOf("let active = true")
    );

    expect(listedFastPath).toContain("setDialogLoading(false);");
    expect(detailFetch.indexOf("setEditingRole(null);")).toBeGreaterThanOrEqual(0);
    expect(detailFetch.indexOf("setEditingRole(null);")).toBeLessThan(
      detailFetch.indexOf(".getRole(query.id)")
    );
    expect(detailFetch.indexOf("setEditingError(null);")).toBeLessThan(
      detailFetch.indexOf(".getRole(query.id)")
    );
    expect(source).toContain("loadError={catalogueError ?? editingError}");
  });
});
