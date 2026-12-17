import { describe, expect, it } from "vitest";

import { resolveDashboardTooltipLeft } from "./dashboard-tooltip-position";

describe("dashboard tooltip containment", () => {
  it("keeps the last plotted point's tooltip within the measured canvas", () => {
    const left = resolveDashboardTooltipLeft(742 / 760, 338, 99.484375);
    expect(left + 99.484375).toBeLessThanOrEqual(338);
    expect(left).toBeCloseTo(338 - 99.484375);
  });

  it("keeps the first plotted point's tooltip within the measured canvas", () => {
    expect(resolveDashboardTooltipLeft(42 / 760, 338, 99.484375)).toBe(0);
  });

  it("centers an interior tooltip on the physical plotted point", () => {
    expect(resolveDashboardTooltipLeft(0.5, 600, 100)).toBe(250);
    expect(resolveDashboardTooltipLeft(0.25, 600, 100)).toBe(100);
  });

  it("adapts to resized canvases and different text widths", () => {
    for (const canvas of [100, 338, 600, 1000, 1450]) {
      for (const width of [0, 80, Math.min(300, canvas), canvas]) {
        for (const point of [0, 0.055, 0.5, 0.976, 1]) {
          const left = resolveDashboardTooltipLeft(point, canvas, width);
          expect(left).toBeGreaterThanOrEqual(0);
          expect(left + width).toBeLessThanOrEqual(canvas);
        }
      }
    }
  });

  it("anchors oversized or initially unmeasured tooltips at the canvas start", () => {
    expect(resolveDashboardTooltipLeft(1, 100, 200)).toBe(0);
    expect(resolveDashboardTooltipLeft(0, 0, 0)).toBe(0);
  });
});
