import { describe, expect, it } from "vitest";

import {
  edgeScroll,
  insertionSlots,
  isDragViewport,
  nearestSlot,
  shiftForSibling,
  wheelPixels
} from "./preview-drag-layout";

const view = { frameTop: -120, visibleTop: 96, visibleBottom: 796, zoom: 0.5 };
const boxes = [
  { top: 100, bottom: 460 },
  { top: 460, bottom: 660 },
  { top: 660, bottom: 740 },
  { top: 740, bottom: 1060 }
];

describe("preview drag", () => {
  it("switches at neighboring midpoints independently of the lifted section height", () => {
    const slots = insertionSlots(boxes, 1);
    expect(slots).toEqual([-360, 0, 80, 400]);
    expect(insertionSlots(boxes, -1)).toEqual([]);
    expect(nearestSlot(slots, 39, 1)).toBe(1);
    expect(nearestSlot(slots, 41, 1)).toBe(2);
    expect(nearestSlot(slots, 300, 1)).toBe(3);
    expect(nearestSlot(slots, -181, 1)).toBe(0);
    expect(nearestSlot(slots, 0, 1)).toBe(1);
  });

  it("shifts only siblings crossed by the dragged section, in either direction", () => {
    const shifted = (to: number) => boxes.map((_, i) => shiftForSibling(i, 1, to, 200));
    expect(shifted(3)).toEqual([0, 0, -200, -200]);
    expect(shifted(0)).toEqual([200, 0, 0, 0]);
    expect(shifted(1)).toEqual([0, 0, 0, 0]);
  });

  it("accelerates toward the visible edges, with bounded steps after a slow frame", () => {
    expect(edgeScroll(400, view, 16)).toBe(0);
    expect(edgeScroll(106, view, 16)).toBeLessThan(edgeScroll(151, view, 16));
    expect(edgeScroll(106, view, 16)).toBe(-edgeScroll(786, view, 16));
    expect(edgeScroll(1000, view, 500)).toBe(edgeScroll(796, view, 32));
    expect(edgeScroll(796, view, 16)).toBeGreaterThan(0);
  });

  it("supports wheel, trackpad and line/page deltas without unbounded jumps", () => {
    expect(wheelPixels(0, 3.5, 796)).toBe(3.5);
    expect(wheelPixels(1, -2, 796)).toBe(-32);
    expect(wheelPixels(2, 1, 796)).toBe(240);
    expect(wheelPixels(0, -4000, 796)).toBe(-240);
  });

  it("accepts scaled viewports and rejects invalid or inverted dimensions", () => {
    expect(isDragViewport(view)).toBe(true);
    expect(isDragViewport({ ...view, frameTop: NaN })).toBe(false);
    expect(isDragViewport({ ...view, visibleBottom: view.visibleTop })).toBe(false);
    expect(isDragViewport({ ...view, zoom: 0 })).toBe(false);
    expect(isDragViewport({ ...view, zoom: 3 })).toBe(false);
  });
});
