import { describe, expect, it } from "vitest";

import {
  WheelInputClassifier,
  classifyWheelInput,
  dampedScrollStep,
  magneticScrollDurationMs,
  magneticScrollPhasesMs,
  magneticScrollProgress,
  nestedScrollerConsumesDelta,
  nextScrollTarget,
  normalizePageScrollProfile,
  normalizeWheelDelta,
  resolveSamePageHash,
  resolvePageScrollMode
} from "./smooth-scroll-policy";

describe("balanced page scrolling policy", () => {
  it("accepts only allowlisted CMS motion profiles and fails closed", () => {
    expect(normalizePageScrollProfile("subtle")).toBe("subtle");
    expect(normalizePageScrollProfile("standard")).toBe("standard");
    expect(normalizePageScrollProfile("expressive")).toBe("expressive");
    expect(normalizePageScrollProfile("cinematic")).toBe("off");
    expect(normalizePageScrollProfile(undefined)).toBe("off");
  });

  it("enhances only same-document hash destinations", () => {
    const currentHref = "https://taskedin.test/en?source=nav";

    expect(resolveSamePageHash("#pricing", currentHref)).toBe("#pricing");
    expect(resolveSamePageHash("/en?source=nav#faq", currentHref)).toBe("#faq");
    expect(resolveSamePageHash("/en#faq", currentHref)).toBeNull();
    expect(resolveSamePageHash("/about#team", currentHref)).toBeNull();
    expect(resolveSamePageHash("https://example.com/en?source=nav#faq", currentHref)).toBeNull();
    expect(resolveSamePageHash("/en?source=nav", currentHref)).toBeNull();
  });

  it("enhances only visible fine-pointer sessions that allow motion", () => {
    expect(
      resolvePageScrollMode({
        documentVisible: true,
        finePointer: true,
        prefersReducedMotion: false,
        profile: "standard"
      })
    ).toBe("enhanced");
    expect(
      resolvePageScrollMode({
        documentVisible: true,
        finePointer: true,
        prefersReducedMotion: true,
        profile: "standard"
      })
    ).toBe("native");
    expect(
      resolvePageScrollMode({
        documentVisible: true,
        finePointer: false,
        prefersReducedMotion: false,
        profile: "standard"
      })
    ).toBe("native");
    expect(
      resolvePageScrollMode({
        documentVisible: false,
        finePointer: true,
        prefersReducedMotion: false,
        profile: "standard"
      })
    ).toBe("native");
    expect(
      resolvePageScrollMode({
        documentVisible: true,
        finePointer: true,
        prefersReducedMotion: false,
        profile: "off"
      })
    ).toBe("native");
  });

  it("distinguishes traditional wheel input from precision and modified gestures", () => {
    expect(
      classifyWheelInput({
        ctrlKey: false,
        deltaMode: 1,
        deltaX: 0,
        deltaY: 3,
        metaKey: false,
        shiftKey: false
      })
    ).toBe("mouse");
    expect(
      classifyWheelInput({
        ctrlKey: false,
        deltaMode: 0,
        deltaX: 0,
        deltaY: 120,
        metaKey: false,
        shiftKey: false,
        wheelDeltaY: -120
      })
    ).toBe("mouse");
    expect(
      classifyWheelInput({
        ctrlKey: false,
        deltaMode: 0,
        deltaX: 0.5,
        deltaY: 8.5,
        metaKey: false,
        shiftKey: false
      })
    ).toBe("native");
    expect(
      classifyWheelInput({
        ctrlKey: true,
        deltaMode: 0,
        deltaX: 0,
        deltaY: 120,
        metaKey: false,
        shiftKey: false
      })
    ).toBe("native");
    expect(
      classifyWheelInput({
        ctrlKey: false,
        deltaMode: 0,
        deltaX: 80,
        deltaY: 20,
        metaKey: false,
        shiftKey: false
      })
    ).toBe("native");
  });

  it("keeps realistic precision-trackpad streams native, including fast integer deltas", () => {
    const classifier = new WheelInputClassifier();
    const deltas = [100, 82, 47, 18, 6.25];

    const results = deltas.map((deltaY, index) =>
      classifier.classify({
        ctrlKey: false,
        deltaMode: 0,
        deltaX: index === 0 ? 1 : 0,
        deltaY,
        metaKey: false,
        shiftKey: false,
        timeStamp: 1_000 + index * 12
      })
    );

    expect(results).toEqual(["native", "native", "native", "native", "native"]);
  });

  it("recognizes common browser mouse-wheel streams without treating one ambiguous pixel event as mouse", () => {
    const classifier = new WheelInputClassifier();
    const base = {
      ctrlKey: false,
      deltaMode: 0,
      deltaX: 0,
      metaKey: false,
      shiftKey: false
    };

    expect(classifier.classify({ ...base, deltaY: 100, timeStamp: 1_000 })).toBe("native");
    expect(classifier.classify({ ...base, deltaY: 100, timeStamp: 1_080 })).toBe("native");
    expect(classifier.classify({ ...base, deltaY: 100, timeStamp: 1_160 })).toBe("mouse");
    expect(classifier.classify({ ...base, deltaY: 100, timeStamp: 1_240 })).toBe("mouse");

    const chromiumClassifier = new WheelInputClassifier();
    expect(
      chromiumClassifier.classify({
        ...base,
        deltaY: 100,
        timeStamp: 2_000,
        wheelDeltaY: -120
      })
    ).toBe("mouse");
  });

  it("normalizes mouse-wheel units without allowing a single event to jump a viewport", () => {
    expect(normalizeWheelDelta({ deltaMode: 0, deltaY: 120, viewportHeight: 900 })).toBe(160);
    expect(normalizeWheelDelta({ deltaMode: 1, deltaY: 3, viewportHeight: 900 })).toBe(160);
    expect(normalizeWheelDelta({ deltaMode: 2, deltaY: 1, viewportHeight: 900 })).toBe(320);
    expect(normalizeWheelDelta({ deltaMode: 0, deltaY: -800, viewportHeight: 900 })).toBe(-320);
  });

  it("accumulates matching wheel input, resets opposing momentum, and clamps page bounds", () => {
    expect(
      nextScrollTarget({
        active: true,
        currentY: 400,
        deltaY: 120,
        maxY: 2_000,
        targetY: 800
      })
    ).toBe(920);
    expect(
      nextScrollTarget({
        active: true,
        currentY: 400,
        deltaY: -120,
        maxY: 2_000,
        targetY: 800
      })
    ).toBe(280);
    expect(
      nextScrollTarget({
        active: false,
        currentY: 1_950,
        deltaY: 120,
        maxY: 2_000,
        targetY: 0
      })
    ).toBe(2_000);
  });

  it("moves toward the target with profile-aware damping and settles without overshoot", () => {
    const subtle = dampedScrollStep({
      elapsedMs: 16,
      positionY: 0,
      profile: "subtle",
      targetY: 800,
      velocityY: 0
    });
    const standard = dampedScrollStep({
      elapsedMs: 16,
      positionY: 0,
      profile: "standard",
      targetY: 800,
      velocityY: 0
    });
    const expressive = dampedScrollStep({
      elapsedMs: 16,
      positionY: 0,
      profile: "expressive",
      targetY: 800,
      velocityY: 0
    });

    expect(subtle.positionY).toBeGreaterThan(standard.positionY);
    expect(standard.positionY).toBeGreaterThan(expressive.positionY);
    expect(expressive.positionY).toBeGreaterThan(0);
    expect(subtle.positionY).toBeLessThan(800);
    expect(subtle.velocityY).toBeGreaterThan(standard.velocityY);
    expect(standard.velocityY).toBeGreaterThan(expressive.velocityY);
    expect(standard.settled).toBe(false);

    const wheel = dampedScrollStep({
      elapsedMs: 16,
      pace: "wheel",
      positionY: 0,
      profile: "standard",
      targetY: 800,
      velocityY: 0
    });

    expect(wheel.positionY).toBeGreaterThan(0);
    expect(wheel.positionY).toBeLessThan(expressive.positionY);

    expect(
      dampedScrollStep({
        elapsedMs: 16,
        positionY: 799,
        profile: "standard",
        targetY: 800,
        velocityY: 10
      })
    ).toEqual({ positionY: 800, settled: true, velocityY: 0 });
  });

  it("uses exact 350ms slow, 300ms fast, and 350ms slow magnetic phases", () => {
    const samples = Array.from({ length: 21 }, (_, index) => magneticScrollProgress(index * 50));

    expect(magneticScrollPhasesMs).toEqual({ closingSlow: 350, fast: 300, openingSlow: 350 });
    expect(magneticScrollDurationMs).toBe(1_000);
    expect(magneticScrollProgress(0)).toBe(0);
    expect(magneticScrollProgress(250)).toBeLessThan(0.2);
    expect(magneticScrollProgress(350)).toBeCloseTo(7 / 26, 8);
    expect(magneticScrollProgress(500)).toBeCloseTo(0.5, 5);
    expect(magneticScrollProgress(650)).toBeCloseTo(19 / 26, 8);
    expect(magneticScrollProgress(750)).toBeGreaterThan(0.8);
    expect(magneticScrollProgress(999)).toBeLessThan(1);
    expect(magneticScrollProgress(1_000)).toBe(1);
    expect(magneticScrollProgress(350)).toBeCloseTo(1 - magneticScrollProgress(650), 8);
    expect(magneticScrollProgress(650) - magneticScrollProgress(350)).toBeGreaterThan(
      magneticScrollProgress(350)
    );
    expect(samples.every((sample, index) => index === 0 || sample >= samples[index - 1]!)).toBe(
      true
    );
  });

  it("yields while an ancestor can consume the requested vertical direction", () => {
    expect(
      nestedScrollerConsumesDelta({
        clientHeight: 400,
        deltaY: 120,
        scrollHeight: 1_000,
        scrollTop: 200
      })
    ).toBe(true);
    expect(
      nestedScrollerConsumesDelta({
        clientHeight: 400,
        deltaY: 120,
        scrollHeight: 1_000,
        scrollTop: 600
      })
    ).toBe(false);
    expect(
      nestedScrollerConsumesDelta({
        clientHeight: 400,
        deltaY: -120,
        scrollHeight: 1_000,
        scrollTop: 0
      })
    ).toBe(false);
    expect(
      nestedScrollerConsumesDelta({
        clientHeight: 400,
        deltaY: 120,
        scrollHeight: 400,
        scrollTop: 0
      })
    ).toBe(false);
  });
});
