import { describe, expect, it } from "vitest";

import {
  fixedToolbarOffsets,
  resolveFixedToolbarState,
  resolveFixedToolbarTop
} from "./fixed-toolbar-state";

const baseMeasurements = {
  boundaryBottom: 2200,
  boundaryTop: -40,
  containerLeft: 96,
  containerWidth: 940,
  offsetTop: 72,
  toolbarHeight: 74
};

describe("resolveFixedToolbarState", () => {
  it("uses only the global Admin header as the fixed toolbar top edge", () => {
    expect(resolveFixedToolbarTop({ adminHeaderHeight: 72 })).toBe(72);
    expect(resolveFixedToolbarTop({ adminHeaderHeight: -4 })).toBe(0);
  });

  it("separates the toolbar top edge from its bottom edge", () => {
    expect(fixedToolbarOffsets(144, 74)).toEqual({ top: 144, bottom: 218 });
    expect(fixedToolbarOffsets(72, 0)).toEqual({ top: 72, bottom: 72 });
  });

  it("keeps the toolbar in flow before its editor boundary reaches the header", () => {
    expect(resolveFixedToolbarState({ ...baseMeasurements, boundaryTop: 90 })).toEqual({
      mode: "flow",
      height: 74
    });
  });

  it("preserves the measured left edge and width while fixed", () => {
    expect(resolveFixedToolbarState(baseMeasurements)).toEqual({
      mode: "fixed",
      height: 74,
      left: 96,
      top: 72,
      width: 940
    });
  });

  it("releases the toolbar before it can leave the editor boundary", () => {
    expect(resolveFixedToolbarState({ ...baseMeasurements, boundaryBottom: 140 })).toEqual({
      mode: "bounded",
      height: 74
    });
  });

  it("falls back to flow when the measured container has no width", () => {
    expect(resolveFixedToolbarState({ ...baseMeasurements, containerWidth: 0 })).toEqual({
      mode: "flow",
      height: 74
    });
  });
});
