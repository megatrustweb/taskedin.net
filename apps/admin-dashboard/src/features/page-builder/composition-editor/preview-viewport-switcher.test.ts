import { describe, expect, it } from "vitest";
import { fitPreviewZoom, minimumZoom } from "./preview-viewport-switcher";
import { viewportModes } from "./preview-viewports";

describe("fitting the page preview to the available canvas", () => {
  it("keeps the preset until measured and never enlarges it on wide screens", () => {
    for (const preset of viewportModes) {
      expect(fitPreviewZoom(0, preset)).toBe(preset.zoom);
      expect(fitPreviewZoom(4000, preset)).toBe(preset.zoom);
    }
  });

  it("reserves the frame border and rounds down to avoid horizontal scrolling", () => {
    expect(fitPreviewZoom(330, viewportModes[0])).toBe(0.84);
    expect(fitPreviewZoom(700, viewportModes[3])).toBe(0.48);
    for (const preset of viewportModes) {
      for (const width of [265, 320, 575, 700, 1050]) {
        expect(fitPreviewZoom(width, preset) * preset.width + 2).toBeLessThanOrEqual(width);
      }
    }
  });

  it("uses the minimum readable zoom on a very narrow canvas", () => {
    expect(fitPreviewZoom(180, viewportModes[4])).toBe(minimumZoom);
  });
});
