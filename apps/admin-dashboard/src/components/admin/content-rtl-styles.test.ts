import { describe, expect, it } from "vitest";
import { readAdminStyles } from "../../test/read-admin-styles";

const css = readAdminStyles();

describe("Content collection RTL styles", () => {
  it("uses logical alignment for shared Admin tables and media-picker items", () => {
    const tableCells = css.match(/th,\s*td\s*\{[^}]+\}/)?.[0] ?? "";
    const mediaItem = css.match(/\.media-picker-item\s*\{[^}]+\}/)?.[0] ?? "";

    expect(tableCells).toContain("text-align: start");
    expect(mediaItem).toContain("text-align: start");
    expect(`${tableCells}\n${mediaItem}`).not.toMatch(/text-align:\s*(?:left|right)/);
  });
});
