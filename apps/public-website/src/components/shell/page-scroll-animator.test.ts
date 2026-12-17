import { describe, expect, it } from "vitest";

import { PageScrollAnimator, type PageScrollAnimationEnvironment } from "./page-scroll-animator";

function createEnvironment({ initialY = 0, quantizeWrites = false } = {}) {
  let currentTime = 0;
  let nextFrameId = 1;
  let maxReadCount = 0;
  let readCount = 0;
  let scrollY = initialY;
  const frames = new Map<number, FrameRequestCallback>();
  const writes: number[] = [];

  const environment: PageScrollAnimationEnvironment = {
    cancelFrame(frameId) {
      frames.delete(frameId);
    },
    maxY() {
      maxReadCount += 1;
      return 1_200;
    },
    now() {
      return currentTime;
    },
    readY() {
      readCount += 1;
      return scrollY;
    },
    requestFrame(callback) {
      const frameId = nextFrameId++;
      frames.set(frameId, callback);
      return frameId;
    },
    writeY(nextY) {
      scrollY = quantizeWrites ? Math.round(nextY) : nextY;
      writes.push(nextY);
    }
  };

  const runNextFrame = (time: number) => {
    const next = frames.entries().next().value as [number, FrameRequestCallback] | undefined;
    if (!next) throw new Error("Expected a scheduled animation frame.");
    frames.delete(next[0]);
    currentTime = time;
    next[1](time);
  };

  return {
    environment,
    frameCount: () => frames.size,
    maxReadCount: () => maxReadCount,
    readCount: () => readCount,
    readY: () => scrollY,
    runNextFrame,
    writes
  };
}

describe("PageScrollAnimator", () => {
  it("eases toward a requested position with one scheduled frame at a time", () => {
    const harness = createEnvironment();
    const animator = new PageScrollAnimator(harness.environment);

    animator.scrollTo(800, "standard");
    animator.scrollTo(800, "standard");

    expect(animator.active).toBe(true);
    expect(harness.frameCount()).toBe(1);
    harness.runNextFrame(16);
    expect(harness.readY()).toBeGreaterThan(0);
    expect(harness.readY()).toBeLessThan(800);
    expect(harness.frameCount()).toBe(1);
  });

  it("settles exactly at the clamped target and invokes completion once", () => {
    const harness = createEnvironment();
    const animator = new PageScrollAnimator(harness.environment);
    let completions = 0;

    animator.scrollTo(4_000, "subtle", () => {
      completions += 1;
    });

    for (let frame = 1; frame <= 90 && animator.active; frame += 1) {
      harness.runNextFrame(frame * 16);
    }

    expect(animator.active).toBe(false);
    expect(harness.readY()).toBe(1_200);
    expect(completions).toBe(1);
    expect(harness.frameCount()).toBe(0);
  });

  it("drops accumulated forward momentum when wheel input reverses direction", () => {
    const harness = createEnvironment();
    const animator = new PageScrollAnimator(harness.environment);

    animator.scrollBy(240, "standard");
    harness.runNextFrame(16);
    const afterForwardFrame = harness.readY();
    animator.scrollBy(-120, "standard");

    expect(animator.targetY).toBe(Math.max(0, afterForwardFrame - 120));
  });

  it("gives wheel input a more perceptible glide than a default programmatic scroll", () => {
    const wheelHarness = createEnvironment();
    const defaultHarness = createEnvironment();
    const wheelAnimator = new PageScrollAnimator(wheelHarness.environment);
    const defaultAnimator = new PageScrollAnimator(defaultHarness.environment);

    wheelAnimator.scrollBy(160, "standard");
    defaultAnimator.scrollTo(160, "standard");
    wheelHarness.runNextFrame(16);
    defaultHarness.runNextFrame(16);

    expect(wheelHarness.readY()).toBeGreaterThan(0);
    expect(wheelHarness.readY()).toBeLessThan(defaultHarness.readY());
  });

  it("settles a wheel glide exactly without overshooting its accumulated target", () => {
    const harness = createEnvironment({ quantizeWrites: true });
    const animator = new PageScrollAnimator(harness.environment);
    let elapsedFrames = 0;

    animator.scrollBy(160, "standard");
    for (let frame = 1; frame <= 90 && animator.active; frame += 1) {
      harness.runNextFrame(frame * 16);
      elapsedFrames = frame;
    }

    expect(harness.readY()).toBe(160);
    expect(harness.writes.every((position) => position >= 0 && position <= 160)).toBe(true);
    expect(elapsedFrames).toBeLessThanOrEqual(35);
    expect(animator.active).toBe(false);
  });

  it("reports cancellation without writing another position", () => {
    const harness = createEnvironment();
    const animator = new PageScrollAnimator(harness.environment);
    const outcomes: string[] = [];

    animator.scrollTo(800, "standard", (outcome) => outcomes.push(outcome));
    animator.cancel();

    expect(animator.active).toBe(false);
    expect(harness.frameCount()).toBe(0);
    expect(harness.writes).toEqual([]);
    expect(outcomes).toEqual(["cancelled"]);
  });

  it("cancels the prior owned request when wheel input takes control", () => {
    const harness = createEnvironment();
    const animator = new PageScrollAnimator(harness.environment);
    const outcomes: string[] = [];

    animator.scrollTo(800, "standard", (outcome) => outcomes.push(outcome));
    animator.scrollBy(-120, "standard");

    expect(outcomes).toEqual(["cancelled"]);
  });

  it("settles when the browser quantizes sub-pixel writes at high refresh rates", () => {
    const harness = createEnvironment({ quantizeWrites: true });
    const animator = new PageScrollAnimator(harness.environment);

    animator.scrollTo(120, "standard");
    for (let frame = 1; frame <= 240 && animator.active; frame += 1) {
      harness.runNextFrame(frame * 6);
    }

    expect(harness.readY()).toBe(120);
    expect(animator.active).toBe(false);
    expect(harness.frameCount()).toBe(0);
  });

  it("settles a quantized high-refresh scroll without a prolonged one-pixel tail", () => {
    const harness = createEnvironment({ quantizeWrites: true });
    const animator = new PageScrollAnimator(harness.environment);
    const changedPositions: number[] = [];
    let priorY = harness.readY();
    let elapsedFrames = 0;

    animator.scrollTo(120, "standard");
    for (let frame = 1; frame <= 240 && animator.active; frame += 1) {
      harness.runNextFrame(frame * 6);
      elapsedFrames = frame;
      const nextY = harness.readY();
      if (nextY !== priorY) changedPositions.push(nextY);
      priorY = nextY;
    }

    const changedDeltas = changedPositions.map((position, index) =>
      index === 0 ? position : position - changedPositions[index - 1]!
    );
    let currentOnePixelRun = 0;
    let longestOnePixelRun = 0;
    for (const delta of changedDeltas) {
      currentOnePixelRun = delta === 1 ? currentOnePixelRun + 1 : 0;
      longestOnePixelRun = Math.max(longestOnePixelRun, currentOnePixelRun);
    }

    expect(harness.readY()).toBe(120);
    expect(elapsedFrames).toBeLessThanOrEqual(45);
    expect(longestOnePixelRun).toBeLessThanOrEqual(8);
    expect(changedDeltas.at(-1)).toBe(1);
  });

  it("uses its fractional animation state instead of reading layout on every frame", () => {
    const harness = createEnvironment({ quantizeWrites: true });
    const animator = new PageScrollAnimator(harness.environment);

    animator.scrollTo(800, "standard");
    for (let frame = 1; frame <= 8; frame += 1) harness.runNextFrame(frame * 6);

    expect(harness.readCount()).toBe(2);
  });

  it("samples page bounds once per request instead of reading layout on every frame", () => {
    const harness = createEnvironment({ quantizeWrites: true });
    const animator = new PageScrollAnimator(harness.environment);

    animator.scrollTo(800, "standard");
    for (let frame = 1; frame <= 8; frame += 1) harness.runNextFrame(frame * 6);

    expect(harness.maxReadCount()).toBe(1);
  });

  it("settles a quick programmatic scroll sooner while preserving the exact target", () => {
    const standardHarness = createEnvironment({ initialY: 1_200, quantizeWrites: true });
    const quickHarness = createEnvironment({ initialY: 1_200, quantizeWrites: true });
    const standardAnimator = new PageScrollAnimator(standardHarness.environment);
    const quickAnimator = new PageScrollAnimator(quickHarness.environment);
    let standardFrames = 0;
    let quickFrames = 0;

    standardAnimator.scrollTo(0, "standard");
    quickAnimator.scrollTo(0, "standard", undefined, "quick");
    for (let frame = 1; frame <= 120 && standardAnimator.active; frame += 1) {
      standardHarness.runNextFrame(frame * 16);
      standardFrames = frame;
    }
    for (let frame = 1; frame <= 120 && quickAnimator.active; frame += 1) {
      quickHarness.runNextFrame(frame * 16);
      quickFrames = frame;
    }

    expect(standardHarness.readY()).toBe(0);
    expect(quickHarness.readY()).toBe(0);
    expect(quickFrames).toBeLessThan(standardFrames);
  });

  it("runs the magnetic back-to-top pace for the full 1000ms slow-fast-slow journey", () => {
    const harness = createEnvironment();
    const animator = new PageScrollAnimator(harness.environment);

    animator.scrollTo(1_200, "standard", undefined, "magnetic");
    harness.runNextFrame(250);
    const quarterY = harness.readY();
    harness.runNextFrame(500);
    const halfwayY = harness.readY();
    harness.runNextFrame(750);
    const threeQuarterY = harness.readY();
    harness.runNextFrame(999);

    expect(quarterY).toBeGreaterThan(0);
    expect(quarterY).toBeLessThan(240);
    expect(halfwayY).toBeCloseTo(600, 0);
    expect(threeQuarterY).toBeGreaterThan(960);
    expect(harness.readY()).toBeLessThan(1_200);
    expect(animator.active).toBe(true);

    harness.runNextFrame(1_000);
    expect(harness.readY()).toBe(1_200);
    expect(animator.active).toBe(false);
  });
});
