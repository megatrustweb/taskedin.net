import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("RoleDialog failure state", () => {
  it("shows a detail load error before the missing-role loading state", () => {
    const source = readFileSync(new URL("./role-dialog.tsx", import.meta.url), "utf8");
    const content = source.slice(source.indexOf("{loadError"), source.indexOf("<form"));

    expect(content.indexOf("loadError")).toBeLessThan(content.indexOf("isLoading"));
  });
});
