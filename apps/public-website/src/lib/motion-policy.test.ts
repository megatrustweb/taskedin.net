import { describe, expect, it } from "vitest";

import {
  HOME_MOTION_TIMINGS,
  motionWindowClassForWidth,
  resolveMotionPolicy,
  type MotionPointer,
  type MotionProfile,
  type MotionSectionPreset,
  type MotionWindowClass
} from "./motion-policy";

const profiles: MotionProfile[] = ["off", "subtle", "standard", "expressive"];
const sectionMotions: MotionSectionPreset[] = ["none", "reveal", "float", "slider", "interactive"];
const windowClasses: MotionWindowClass[] = ["compact", "medium", "expanded", "large", "extraLarge"];
const pointers: MotionPointer[] = ["fine", "coarse"];

describe("adaptive Home motion policy", () => {
  it("allows compact ambient effects only by opt-in while visible and motion is allowed", () => {
    const compact = {
      profile: "standard",
      windowClass: "compact",
      sectionMotion: "reveal",
      pointer: "coarse",
      documentVisible: true,
      focusWithin: false,
      hovered: false,
      intensity: 45,
      prefersReducedMotion: false,
      requestedAutoplay: true,
      userStopped: false
    };
    const optedIn = { ...compact, allowCompactContinuous: true };
    expect(resolveMotionPolicy(compact).continuousState).toBe("disabled");
    expect(resolveMotionPolicy(optedIn).continuousState).toBe("running");
    expect(resolveMotionPolicy({ ...optedIn, documentVisible: false }).continuousState).toBe(
      "paused"
    );
    expect(resolveMotionPolicy({ ...optedIn, prefersReducedMotion: true }).continuousState).toBe(
      "disabled"
    );
    expect(resolveMotionPolicy({ ...optedIn, profile: "off" }).continuousState).toBe("disabled");
  });
  it.each([
    [599, "compact"],
    [600, "medium"],
    [839, "medium"],
    [840, "expanded"],
    [1199, "expanded"],
    [1200, "large"],
    [1599, "large"],
    [1600, "extraLarge"]
  ] as const)("maps width %i to the exact %s MD3 window", (width, expected) => {
    expect(motionWindowClassForWidth(width)).toBe(expected);
  });

  it("keeps the approved phrase cohort, transition, reveal, and interaction timing as data", () => {
    expect(HOME_MOTION_TIMINGS).toEqual({
      capabilityTransitionMs: 750,
      heroReveal: {
        badge: { completeByMs: 650, delayMs: 0, translateYPx: -18 },
        cta: { completeByMs: 1500, delayMs: 850, translateYPx: 22 },
        headline: { completeByMs: 950, delayMs: 200, translateYPx: 36 },
        media: { completeByMs: 2200, delayMs: 1200, translateYPx: 70 },
        mobile: { completeByMs: 2550, delayMs: 1550, translateYPx: 70 },
        subtitle: { completeByMs: 1250, delayMs: 550, translateYPx: 28 }
      },
      phrase: {
        cohortMs: 8000,
        easingEnter: "ease-out",
        easingExit: "ease-in",
        scaleFrom: 0.95,
        transitionMs: 500,
        translateYPx: 68
      },
      revealEasing: [0.16, 1, 0.3, 1],
      solutionTabTransitionMs: 300
    });
  });

  it("enforces the complete profile/preset/window/environment/playback cross-product", () => {
    let combinations = 0;

    for (const profile of profiles) {
      for (const sectionMotion of sectionMotions) {
        for (const windowClass of windowClasses) {
          for (const prefersReducedMotion of [false, true]) {
            for (const pointer of pointers) {
              for (const documentVisible of [false, true]) {
                for (const requestedAutoplay of [false, true]) {
                  for (const hovered of [false, true]) {
                    for (const focusWithin of [false, true]) {
                      for (const userStopped of [false, true]) {
                        combinations += 1;
                        const policy = resolveMotionPolicy({
                          documentVisible,
                          focusWithin,
                          hovered,
                          intensity: 100,
                          pointer,
                          prefersReducedMotion,
                          profile,
                          requestedAutoplay,
                          sectionMotion,
                          userStopped,
                          windowClass
                        });
                        const disabled =
                          profile === "off" || prefersReducedMotion || sectionMotion === "none";
                        const autoplayEligible =
                          !disabled &&
                          windowClass !== "compact" &&
                          requestedAutoplay &&
                          (sectionMotion === "slider" || sectionMotion === "interactive");

                        if (disabled) {
                          expect(policy.motionEnabled).toBe(false);
                          expect(policy.spatialTransitions).toBe(false);
                          expect(policy.maxTranslationPx).toBe(0);
                          expect(policy.phraseTranslationPx).toBe(0);
                          expect(policy.continuousState).toBe("disabled");
                          expect(policy.phraseRotationState).toBe("disabled");
                          expect(policy.autoplayState).toBe("disabled");
                          expect(policy.durationScale).toBe(0);
                          expect(policy.capabilityTransitionMs).toBe(0);
                          expect(policy.solutionTabTransitionMs).toBe(0);
                          expect(policy.faqIndicatorTransitionMs).toBe(0);
                        }
                        if (windowClass === "compact") {
                          expect(policy.continuousState).toBe("disabled");
                          expect(policy.autoplayState).toBe("disabled");
                          expect(policy.maxTranslationPx).toBeLessThanOrEqual(18);
                        }
                        if (!disabled) {
                          const expectedDurationScale = windowClass === "compact" ? 0.5 : 1;
                          expect(policy.durationScale).toBe(expectedDurationScale);
                          expect(policy.capabilityTransitionMs).toBe(
                            HOME_MOTION_TIMINGS.capabilityTransitionMs * expectedDurationScale
                          );
                          expect(policy.solutionTabTransitionMs).toBe(
                            HOME_MOTION_TIMINGS.solutionTabTransitionMs * expectedDurationScale
                          );
                          expect(policy.faqIndicatorTransitionMs).toBe(
                            HOME_MOTION_TIMINGS.solutionTabTransitionMs * expectedDurationScale
                          );
                        }
                        if (!documentVisible && !disabled) {
                          expect(policy.phraseRotationState).toBe("paused");
                          if (policy.continuousState !== "disabled") {
                            expect(policy.continuousState).toBe("paused");
                          }
                        }

                        if (!autoplayEligible) {
                          expect(policy.autoplayState).toBe("disabled");
                        } else if (userStopped) {
                          expect(policy.autoplayState).toBe("stopped");
                        } else if (
                          !documentVisible ||
                          focusWithin ||
                          (pointer === "fine" && hovered)
                        ) {
                          expect(policy.autoplayState).toBe("paused");
                        } else {
                          expect(policy.autoplayState).toBe("playing");
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    expect(combinations).toBe(12_800);
  }, 15_000);

  it("bounds subtle and extra-large amplitude below authoritative Figma values", () => {
    const input = {
      documentVisible: true,
      focusWithin: false,
      hovered: false,
      intensity: 100,
      pointer: "fine" as const,
      prefersReducedMotion: false,
      requestedAutoplay: false,
      sectionMotion: "interactive" as const,
      userStopped: false
    };
    const subtle = resolveMotionPolicy({ ...input, profile: "subtle", windowClass: "large" });
    const standard = resolveMotionPolicy({ ...input, profile: "standard", windowClass: "large" });
    const expressive = resolveMotionPolicy({
      ...input,
      profile: "expressive",
      windowClass: "large"
    });
    const extraLarge = resolveMotionPolicy({
      ...input,
      profile: "expressive",
      windowClass: "extraLarge"
    });

    expect(subtle.maxTranslationPx).toBeLessThan(standard.maxTranslationPx);
    expect(subtle.durationScale).toBe(1);
    expect(expressive.maxTranslationPx).toBe(70);
    expect(expressive.phraseTranslationPx).toBe(68);
    expect(extraLarge.maxTranslationPx).toBe(expressive.maxTranslationPx);
    expect(extraLarge.phraseTranslationPx).toBe(expressive.phraseTranslationPx);
    expect(expressive.scaleFrom).toBe(0.95);
  });

  it("allows an explicit compact carousel to autoplay without bypassing motion safeguards", () => {
    const input = {
      allowCompactAutoplay: true,
      documentVisible: true,
      focusWithin: false,
      hovered: false,
      intensity: 55,
      pointer: "coarse",
      prefersReducedMotion: false,
      profile: "standard",
      requestedAutoplay: true,
      sectionMotion: "slider",
      userStopped: false,
      windowClass: "compact"
    } as const;

    expect(resolveMotionPolicy(input).autoplayState).toBe("playing");
    expect(resolveMotionPolicy({ ...input, prefersReducedMotion: true }).autoplayState).toBe(
      "disabled"
    );
    expect(resolveMotionPolicy({ ...input, documentVisible: false }).autoplayState).toBe("paused");
    expect(resolveMotionPolicy({ ...input, focusWithin: true }).autoplayState).toBe("paused");
  });

  it("runs reveal-section decorations only while a large document is visible", () => {
    const input = {
      focusWithin: false,
      hovered: false,
      intensity: 100,
      pointer: "fine" as const,
      prefersReducedMotion: false,
      profile: "expressive" as const,
      requestedAutoplay: false,
      sectionMotion: "reveal" as const,
      userStopped: false,
      windowClass: "large" as const
    };

    expect(resolveMotionPolicy({ ...input, documentVisible: true }).continuousState).toBe(
      "running"
    );
    expect(resolveMotionPolicy({ ...input, documentVisible: false }).continuousState).toBe(
      "paused"
    );
  });

  it("pauses coordinated Hero motion after an explicit user stop", () => {
    const policy = resolveMotionPolicy({
      documentVisible: true,
      focusWithin: false,
      hovered: false,
      intensity: 100,
      pointer: "fine",
      prefersReducedMotion: false,
      profile: "expressive",
      requestedAutoplay: false,
      sectionMotion: "reveal",
      userStopped: true,
      windowClass: "large"
    });

    expect(policy.continuousState).toBe("paused");
    expect(policy.phraseRotationState).toBe("paused");
  });

  it("keeps authoritative timing exact for subtle and every non-compact window", () => {
    for (const profile of ["subtle", "standard", "expressive"] as const) {
      for (const windowClass of ["medium", "expanded", "large", "extraLarge"] as const) {
        const policy = resolveMotionPolicy({
          documentVisible: true,
          focusWithin: false,
          hovered: false,
          intensity: 100,
          pointer: "fine",
          prefersReducedMotion: false,
          profile,
          requestedAutoplay: false,
          sectionMotion: "interactive",
          userStopped: false,
          windowClass
        });

        expect(policy.durationScale).toBe(1);
        expect(policy.capabilityTransitionMs).toBe(750);
        expect(policy.solutionTabTransitionMs).toBe(300);
        expect(policy.faqIndicatorTransitionMs).toBe(300);
      }
    }
  });

  it("fails closed for unrecognized persisted or browser values", () => {
    expect(
      resolveMotionPolicy({
        documentVisible: true,
        focusWithin: false,
        hovered: false,
        intensity: 200,
        pointer: "touch",
        prefersReducedMotion: false,
        profile: "cinematic",
        requestedAutoplay: true,
        sectionMotion: "spin",
        userStopped: false,
        windowClass: "cinema"
      })
    ).toMatchObject({
      autoplayState: "disabled",
      continuousState: "disabled",
      maxTranslationPx: 0,
      motionEnabled: false,
      pointer: "coarse",
      profile: "off",
      sectionMotion: "none",
      windowClass: "compact"
    });
    expect(motionWindowClassForWidth(Number.NaN)).toBe("compact");
  });

  it("treats zero CMS intensity as immediate functional state", () => {
    expect(
      resolveMotionPolicy({
        documentVisible: true,
        focusWithin: false,
        hovered: false,
        intensity: 0,
        pointer: "fine",
        prefersReducedMotion: false,
        profile: "expressive",
        requestedAutoplay: true,
        sectionMotion: "interactive",
        userStopped: false,
        windowClass: "large"
      })
    ).toMatchObject({
      autoplayState: "disabled",
      faqIndicatorTransitionMs: 0,
      motionEnabled: false,
      phraseRotationState: "disabled",
      spatialTransitions: false
    });
  });
});
