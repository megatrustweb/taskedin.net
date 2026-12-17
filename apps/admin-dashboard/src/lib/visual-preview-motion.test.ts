import { describe, expect, it } from "vitest";

import { resolveVisualPreviewViewport } from "./visual-preview-motion";

describe("visual preview motion bridge", () => {
  it("maps the scaled canvas position into logical preview scroll coordinates", () => {
    expect(
      resolveVisualPreviewViewport({
        currentWindowScrollY: 900,
        previousDirection: "down",
        previousWindowScrollY: 700,
        stageTop: -450,
        viewportHeight: 900,
        zoom: 0.5
      })
    ).toEqual({ direction: "down", scrollY: 900, viewportHeight: 900 });
  });

  it("preserves direction while stationary and reports upward editor scrolling", () => {
    expect(
      resolveVisualPreviewViewport({
        currentWindowScrollY: 500,
        previousDirection: "down",
        previousWindowScrollY: 700,
        stageTop: 120,
        viewportHeight: 768,
        zoom: 0.6
      })
    ).toEqual({ direction: "up", scrollY: 0, viewportHeight: 768 });

    expect(
      resolveVisualPreviewViewport({
        currentWindowScrollY: 500,
        previousDirection: "up",
        previousWindowScrollY: 500,
        stageTop: -120,
        viewportHeight: 768,
        zoom: 0
      }).direction
    ).toBe("up");
  });
});
