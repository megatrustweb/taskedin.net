import { describe, expect, it } from "vitest";
import { fitPreviewZoom, minimumZoom } from "./preview-viewport-switcher";
import { responsiveViewport, viewportModes, windowViewport } from "./preview-viewports";

describe("fitting the page preview to the available canvas", () => {
  it("keeps Wide representative on compact screens and matches actual extra-large windows", () => {
    expect(windowViewport("wide", 1599, 900)).toMatchObject({ width: 1728, height: 960 });
    expect(windowViewport("wide", 1600, 900)).toMatchObject({ width: 1600, height: 900 });
    expect(windowViewport("wide", 1920, 1080)).toMatchObject({ width: 1920, height: 1080 });
  });

  it("fits the visual scale while preserving the actual responsive layout dimensions", () => {
    const device = responsiveViewport(1920, 1080, true);
    expect(fitPreviewZoom(962, device)).toBe(0.5);
    expect(device).toMatchObject({ width: 1920, height: 1080, followWindow: true });
    expect(responsiveViewport(844, 390)).toMatchObject({
      width: 844,
      height: 390,
      followWindow: false
    });
  });

  it("normalizes invalid dimensions and preserves boundary sizes", () => {
    expect(responsiveViewport(0, NaN)).toMatchObject({ width: 320, height: 240 });
    expect(responsiveViewport(6000, 8000)).toMatchObject({ width: 3840, height: 3840 });
    expect(responsiveViewport(839.6, 1199.1)).toMatchObject({ width: 840, height: 1199 });
  });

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
