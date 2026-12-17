import { readStylesheet } from "../../styles/read-stylesheet";

import postcss from "postcss";
import { describe, expect, it } from "vitest";

import { FEATURE_WHEEL_TICK_INTERVAL_MS } from "./feature-wheel-tick-audio.client";
import { featureWheelOffsets, featureWheelOrigin } from "./feature-wheel-spacing";
import {
  boundedFeatureWheelIndex,
  FEATURE_WHEEL_WHEEL_SETTLE_MS,
  FEATURE_WHEEL_BORDER_GLOW_EDGE_SENSITIVITY,
  featureWheelIndexForKey,
  featureWheelPose,
  reconcileFeatureWheelScrollSelection,
  featureWheelScrollProgress,
  featureWheelStepFromDelta,
  IMMERSIVE_EDGE_HOLD_STEPS,
  immersiveMouseWheelStepAllowed,
  IMMERSIVE_MOUSE_WHEEL_COOLDOWN_MS,
  IMMERSIVE_WHEEL_STEP_THRESHOLD,
  normalizeFeatureWheelDelta,
  shouldCaptureFeatureWheelInput
} from "./feature-option-wheel.client";
import { pointerBorderGlowOpacity } from "./pointer-border-glow";

describe("FeatureOptionWheel interaction helpers", () => {
  it("leaves public scrolling native and captures wheel input only inside the editor preview", () => {
    expect(shouldCaptureFeatureWheelInput({ editorPreview: false, expanded: false })).toBe(false);
    expect(shouldCaptureFeatureWheelInput({ editorPreview: false, expanded: true })).toBe(false);
    expect(shouldCaptureFeatureWheelInput({ editorPreview: true, expanded: false })).toBe(false);
    expect(shouldCaptureFeatureWheelInput({ editorPreview: true, expanded: true })).toBe(true);
  });

  it("keeps the feature-card border glow responsive well before the pointer reaches an edge", () => {
    expect(FEATURE_WHEEL_BORDER_GLOW_EDGE_SENSITIVITY).toBe(156);
    expect(
      pointerBorderGlowOpacity(
        120,
        280,
        { height: 560, left: 0, top: 0, width: 760 },
        FEATURE_WHEEL_BORDER_GLOW_EDGE_SENSITIVITY
      )
    ).toBeGreaterThan(0.2);
  });

  it("bounds wheel movement so page scrolling can continue at either edge", () => {
    expect(boundedFeatureWheelIndex(0, -1, 5)).toBe(0);
    expect(boundedFeatureWheelIndex(0, 1, 5)).toBe(1);
    expect(boundedFeatureWheelIndex(4, 1, 5)).toBe(4);
  });

  it("maps each notchy V2 preview wheel event to exactly one bounded feature step", () => {
    expect(normalizeFeatureWheelDelta({ deltaMode: 0, deltaY: 120, viewportHeight: 900 })).toBe(
      120
    );
    expect(normalizeFeatureWheelDelta({ deltaMode: 1, deltaY: 3, viewportHeight: 900 })).toBe(72);
    expect(normalizeFeatureWheelDelta({ deltaMode: 2, deltaY: -1, viewportHeight: 900 })).toBe(
      -900
    );
    expect(featureWheelStepFromDelta(720)).toBe(1);
    expect(featureWheelStepFromDelta(-720)).toBe(-1);
    expect(featureWheelStepFromDelta(Number.NaN)).toBe(0);
    expect(IMMERSIVE_WHEEL_STEP_THRESHOLD).toBe(64);
    expect(IMMERSIVE_MOUSE_WHEEL_COOLDOWN_MS).toBe(96);
    expect(immersiveMouseWheelStepAllowed(Number.NEGATIVE_INFINITY, 1_000)).toBe(true);
    expect(immersiveMouseWheelStepAllowed(1_000, 1_095)).toBe(false);
    expect(immersiveMouseWheelStepAllowed(1_000, 1_096)).toBe(true);
    expect(FEATURE_WHEEL_WHEEL_SETTLE_MS).toBe(140);
    expect(FEATURE_WHEEL_TICK_INTERVAL_MS).toBe(48);
  });

  it("supports physical vertical keys and direction-aware horizontal keys", () => {
    expect(featureWheelIndexForKey(2, "ArrowUp", 5, "rtl")).toBe(1);
    expect(featureWheelIndexForKey(2, "ArrowDown", 5, "ltr")).toBe(3);
    expect(featureWheelIndexForKey(2, "ArrowLeft", 5, "ltr")).toBe(1);
    expect(featureWheelIndexForKey(2, "ArrowLeft", 5, "rtl")).toBe(3);
    expect(featureWheelIndexForKey(2, "Home", 5, "ltr")).toBe(0);
    expect(featureWheelIndexForKey(2, "End", 5, "ltr")).toBe(4);
  });

  it("keeps a direct keyboard selection authoritative until sticky scroll catches up", () => {
    expect(
      reconcileFeatureWheelScrollSelection({
        pendingIndex: 2,
        scrollIndex: 0,
        state: "active"
      })
    ).toEqual({ index: 2, pendingIndex: 2, resyncScroll: true });
    expect(
      reconcileFeatureWheelScrollSelection({
        pendingIndex: 2,
        scrollIndex: 2,
        state: "active"
      })
    ).toEqual({ index: 2, pendingIndex: null, resyncScroll: false });
    expect(
      reconcileFeatureWheelScrollSelection({
        pendingIndex: 2,
        scrollIndex: 8,
        state: "after"
      })
    ).toEqual({ index: 8, pendingIndex: null, resyncScroll: false });
  });

  it("curves, scales, fades, and blurs options by distance from the selection", () => {
    const active = featureWheelPose(2, 2);
    const adjacent = featureWheelPose(3, 2);
    const distant = featureWheelPose(8, 2);

    expect(active).toMatchObject({ blurPx: 0, opacity: 1, scale: 1, xPx: 0, yPx: 0 });
    expect(adjacent.xPx).toBeLessThan(0);
    expect(adjacent.opacity).toBeLessThan(active.opacity);
    expect(adjacent.yPx).toBeGreaterThan(0);
    expect(adjacent.blurPx).toBe(2);
    expect(adjacent.rotateDeg).toBe(8);
    expect(adjacent.xPx).toBe(-28);
    expect(featureWheelPose(0, 2).xPx).toBe(-68);
    expect(featureWheelPose(0, 3)).toMatchObject({ visible: true, rotateDeg: -16, xPx: -138 });
    expect(featureWheelPose(6, 3)).toMatchObject({ visible: true, rotateDeg: 16, xPx: -138 });
    expect(featureWheelPose(7, 3)).toMatchObject({ visible: false, opacity: 0 });
    expect(distant.visible).toBe(false);
  });

  it("enters and exits along the arc with outward tilts and stable label centers", () => {
    const outer = featureWheelPose(3, 0),
      exiting = featureWheelPose(4, 0);
    expect(exiting.xPx).toBeLessThan(outer.xPx);
    expect(exiting.orbitDeg).toBeGreaterThan(outer.orbitDeg);
    for (const turn of [1, 2, 3, 4]) {
      const above = featureWheelPose(4 - turn, 4),
        below = featureWheelPose(4 + turn, 4);
      expect(above.rotateDeg).toBe(-below.rotateDeg);
      expect(above.orbitDeg).toBe(-below.orbitDeg);
      expect(below.rotateDeg).toBeGreaterThan(0);
      const halfProjection = 125 * below.scale * Math.sin((below.rotateDeg * Math.PI) / 180);
      expect(featureWheelOrigin(below.yPx, 250, 4 + turn, 4) + halfProjection).toBeCloseTo(
        below.yPx - halfProjection
      );
    }
  });

  it("reserves room for wrapped wheel labels above and below the selection", () => {
    const small = { height: 30, width: 180 };
    const wrapped = { height: 98, width: 300 };
    expect(featureWheelOffsets([small, small, small], 1)).toEqual([-112, 0, 112]);
    const offsets = featureWheelOffsets([small, wrapped, wrapped, wrapped, small], 2);
    expect(offsets.slice(1, 4)).toEqual([-160, 0, 160]);
    expect(offsets[4]).toBeLessThan(272);
    expect(offsets[0]).toBe(-Number(offsets[4]));
  });

  it("fits three outer labels on each side without shrinking the selected gap", () => {
    const small = { height: 30, width: 180 };
    expect(featureWheelOffsets(Array(7).fill(small), 3)).toEqual([
      -264, -188, -112, 0, 112, 188, 264
    ]);
  });

  it("separates long rotated text in the direction perpendicular to its neighbour", () => {
    const label = { height: 125, width: 350 };
    const offsets = featureWheelOffsets(Array(7).fill(label), 3);
    for (const step of [1, -1]) {
      for (const turn of [2, 3]) {
        const index = 3 + step * turn;
        const inner = featureWheelPose(index - step, 3);
        const outer = featureWheelPose(index, 3);
        const angle = (Math.abs(inner.rotateDeg) * Math.PI) / 180;
        const delta = (Math.abs(outer.rotateDeg - inner.rotateDeg) * Math.PI) / 180;
        const dy = Math.abs(Number(offsets[index]) - Number(offsets[index - step]));
        const dx = inner.xPx - outer.xPx;
        const distance = dy * Math.cos(angle) - dx * Math.sin(angle);
        const extents =
          (inner.scale * label.height) / 2 +
          outer.scale * ((label.height * Math.cos(delta)) / 2 + label.width * Math.sin(delta));
        expect(distance - extents).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it("maps the shared native sticky scroll range to bounded feature steps", () => {
    const before = featureWheelScrollProgress({
      headerOffset: 72,
      itemCount: 8,
      stageHeight: 3800,
      stageTop: 180,
      viewportHeight: 900
    });
    const middle = featureWheelScrollProgress({
      headerOffset: 72,
      itemCount: 8,
      stageHeight: 3800,
      stageTop: -1414,
      viewportHeight: 900
    });
    const after = featureWheelScrollProgress({
      headerOffset: 0,
      itemCount: 8,
      stageHeight: 3800,
      stageTop: -3100,
      viewportHeight: 900
    });

    expect(before).toMatchObject({ index: 0, progress: 0, state: "before" });
    expect(middle.index).toBeGreaterThanOrEqual(3);
    expect(middle.index).toBeLessThanOrEqual(4);
    expect(middle.state).toBe("active");
    expect(after).toMatchObject({ index: 7, progress: 1, state: "after" });
  });

  it("keeps all nine V2 cards reachable in both directions on the shorter native tracks", () => {
    const css = readStylesheet(new URL("../../styles/home-figma.css", import.meta.url));
    const steps = new Map<string, string>();
    postcss.parse(css).walkDecls("--features-wheel-scroll-step", ({ parent, value }) => {
      if (parent?.type !== "rule" || parent.selector !== ".features-wheel-layout--immersive")
        return;
      if (parent.parent?.type === "atrule") steps.set(parent.parent.params, value);
    });

    const viewportHeight = 900;
    const itemCount = 9;
    const totalSteps = itemCount - 1 + 2 * IMMERSIVE_EDGE_HOLD_STEPS;
    for (const [query, expectedStep] of [
      ["(min-width: 840px) and (max-width: 1199px)", 252],
      ["(min-width: 1200px) and (max-width: 1599px)", 288],
      ["(min-width: 1600px)", 360]
    ] as const) {
      const value = steps.get(query) ?? "";
      const clamp = /^clamp\((\d+)px, (\d+)svh, (\d+)px\)$/.exec(value);
      if (!clamp) throw new Error(`Missing V2 scroll distance for ${query}`);
      const [, min, percent, max] = clamp.map(Number);
      const step = Math.max(min, Math.min(max, (percent * viewportHeight) / 100));
      expect(step, query).toBe(expectedStep);
      const at = (offset: number) =>
        featureWheelScrollProgress({
          edgeHoldSteps: IMMERSIVE_EDGE_HOLD_STEPS,
          headerOffset: 0,
          itemCount,
          stageHeight: viewportHeight + step * totalSteps,
          stageTop: -offset,
          viewportHeight
        });
      for (let index = 1; index < itemCount; index += 1) {
        const boundary = (index + 0.5) * step;
        expect(at(boundary + 1)).toMatchObject({ index, state: "active" });
        expect(at(boundary - 1)).toMatchObject({ index: index - 1, state: "active" });
      }
      expect(at(step * totalSteps)).toMatchObject({ index: itemCount - 1, state: "after" });
    }
  });

  it("holds the immersive first and last cards before the sticky section releases", () => {
    const atEntry = featureWheelScrollProgress({
      edgeHoldSteps: 1,
      headerOffset: 0,
      itemCount: 5,
      stageHeight: 3300,
      stageTop: 0,
      viewportHeight: 900
    });
    const afterEntryHold = featureWheelScrollProgress({
      edgeHoldSteps: 1,
      headerOffset: 0,
      itemCount: 5,
      stageHeight: 3300,
      stageTop: -400,
      viewportHeight: 900
    });
    const secondCard = featureWheelScrollProgress({
      edgeHoldSteps: 1,
      headerOffset: 0,
      itemCount: 5,
      stageHeight: 3300,
      stageTop: -800,
      viewportHeight: 900
    });
    const lastCardHold = featureWheelScrollProgress({
      edgeHoldSteps: 1,
      headerOffset: 0,
      itemCount: 5,
      stageHeight: 3300,
      stageTop: -2000,
      viewportHeight: 900
    });
    const released = featureWheelScrollProgress({
      edgeHoldSteps: 1,
      headerOffset: 0,
      itemCount: 5,
      stageHeight: 3300,
      stageTop: -2399.5,
      viewportHeight: 900
    });

    expect(atEntry).toMatchObject({
      index: 0,
      scrollOffset: 0,
      selectionProgress: 0,
      startHoldRange: 400,
      state: "active"
    });
    expect(afterEntryHold).toMatchObject({ index: 0, selectionProgress: 0 });
    expect(secondCard).toMatchObject({ index: 1, selectionProgress: 0.25 });
    expect(lastCardHold).toMatchObject({
      endHoldRange: 400,
      index: 4,
      selectionProgress: 1,
      state: "active"
    });
    expect(released).toMatchObject({ index: 4, state: "after" });
    expect(released.progress).toBeGreaterThan(0.999);
  });
});
