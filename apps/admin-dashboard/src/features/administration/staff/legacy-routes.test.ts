import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("legacy Staff routes", () => {
  it("redirects create and edit pages to canonical list dialog query state", () => {
    const createRoute = readFileSync(
      new URL("../../../app/(protected)/administration/staff/new/page.tsx", import.meta.url),
      "utf8"
    );
    const editRoute = readFileSync(
      new URL("../../../app/(protected)/administration/staff/[id]/page.tsx", import.meta.url),
      "utf8"
    );

    expect(createRoute).toContain('redirect("/administration/staff?dialog=create")');
    expect(editRoute).toContain("/administration/staff?dialog=edit&id=");
  });
});
