import { describe, expect, it } from "vitest";
import { mediaColumns } from "./grid-layout";

describe("uniform media columns", () => {
  it("fits the page size when complete rows are possible", () => {
    expect(mediaColumns(20, 1200, 12)).toBe(5);
    expect(mediaColumns(20, 1407, 12)).toBe(5);
    expect(mediaColumns(50, 1407, 12)).toBe(5);
    expect(mediaColumns(20, 1680, 12)).toBe(10);
    expect(mediaColumns(20, 820, 12)).toBe(4);
    expect(mediaColumns(10, 820, 12)).toBe(5);
    expect(mediaColumns(20, 340, 12)).toBe(2);
    expect(mediaColumns(20, 0, 12)).toBe(1);
  });
  it("retains columns for partial pages, sparse search results and a lone item", () => {
    for (const width of [280, 320, 420, 600, 890, 1120, 1590, 2048]) {
      for (const pageSize of [1, 2, 7, 10, 13, 19, 20, 50, 100, 200]) {
        const columns = mediaColumns(pageSize, width, 12);
        const card = (width + 12) / columns - 12;
        expect(card).toBeGreaterThanOrEqual(146);
        expect(card).toBeLessThanOrEqual(305);
        if (width >= 320) expect(columns).toBeGreaterThan(1);
      }
    }
  });
});
