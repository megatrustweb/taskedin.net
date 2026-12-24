import { timelineMilestone } from "./about-timeline-layout";
import { describe, expect, it } from "vitest";

import {
  aboutTimelineCardShift,
  aboutTimelineIndexForKey,
  aboutTimelineScrollProgress,
  aboutTimelineScrollTarget
} from "./about-origin-timeline.client";

describe("About origin timeline interaction", () => {
  it("positions cards continuously between checkpoints as document scroll advances", () => {
    expect(aboutTimelineCardShift(4, 0.5, 9, 176)).toBe(0);
    expect(aboutTimelineCardShift(5, 0.5, 9, 176)).toBe(176);
    expect(aboutTimelineCardShift(3, 0.5625, 9, 176)).toBe(-264);
  });

  it("limits the visible markers to four and fades adjacent cards with scroll", () => {
    const at = (p: number) => Array.from({ length: 9 }, (_, i) => timelineMilestone(i, p, 9, 720));
    for (let i = 0; i <= 80; i++) {
      const milestones = at(i / 80);
      expect(milestones.filter((item) => item.marker > 0).length).toBeLessThanOrEqual(4);
      expect(milestones.reduce((v, item) => v + item.card, 0)).toBeCloseTo(1);
    }
    expect(at(0).filter((item) => item.marker === 1)).toHaveLength(4);
    expect(at(0)[4]?.marker).toBe(0);
    expect(at(0.5625)[4]?.card).toBe(0.5);
    expect(at(0.5625)[5]?.card).toBe(0.5);
    expect(at(1)[8]?.card).toBe(1);
  });

  it("maps vertical and logical horizontal keys without escaping the timeline", () => {
    expect(aboutTimelineIndexForKey(2, "ArrowDown", 9, "ltr")).toBe(3);
    expect(aboutTimelineIndexForKey(2, "ArrowUp", 9, "ltr")).toBe(1);
    expect(aboutTimelineIndexForKey(2, "ArrowRight", 9, "ltr")).toBe(3);
    expect(aboutTimelineIndexForKey(2, "ArrowRight", 9, "rtl")).toBe(1);
    expect(aboutTimelineIndexForKey(0, "ArrowUp", 9, "ltr")).toBe(0);
    expect(aboutTimelineIndexForKey(8, "ArrowDown", 9, "ltr")).toBe(8);
    expect(aboutTimelineIndexForKey(4, "Home", 9, "ltr")).toBe(0);
    expect(aboutTimelineIndexForKey(1, "End", 9, "rtl")).toBe(8);
    expect(aboutTimelineIndexForKey(2, "PageDown", 9, "ltr")).toBe(2);
  });

  it("derives the active milestone from the document scrollbar with entry and exit holds", () => {
    const atEntry = aboutTimelineScrollProgress({
      itemCount: 9,
      stageHeight: 5_100,
      stageTop: 0,
      viewportHeight: 900
    });
    const middle = aboutTimelineScrollProgress({
      itemCount: 9,
      stageHeight: 5_100,
      stageTop: -2_100,
      viewportHeight: 900
    });
    const atExit = aboutTimelineScrollProgress({
      itemCount: 9,
      stageHeight: 5_100,
      stageTop: -4_200,
      viewportHeight: 900
    });

    expect(atEntry).toMatchObject({ index: 0, state: "active" });
    expect(middle).toMatchObject({ index: 4, state: "active" });
    expect(atExit).toMatchObject({ index: 8, state: "after" });
  });

  it("maps a selected milestone back to the same document scroll range", () => {
    expect(
      aboutTimelineScrollTarget({
        index: 4,
        itemCount: 9,
        stageDocumentTop: 1_200,
        stageHeight: 5_100,
        viewportHeight: 900
      })
    ).toBe(3_300);
  });
});
