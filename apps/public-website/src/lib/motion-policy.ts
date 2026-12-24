export const motionProfiles = ["off", "subtle", "standard", "expressive"] as const;
export const motionSectionPresets = ["none", "reveal", "float", "slider", "interactive"] as const;
export const motionWindowClasses = [
  "compact",
  "medium",
  "expanded",
  "large",
  "extraLarge"
] as const;
export const motionPointers = ["fine", "coarse"] as const;

export type MotionProfile = (typeof motionProfiles)[number];
export type MotionSectionPreset = (typeof motionSectionPresets)[number];
export type MotionWindowClass = (typeof motionWindowClasses)[number];
export type MotionPointer = (typeof motionPointers)[number];
export type MotionPlaybackState = "disabled" | "paused" | "running";
export type MotionAutoplayState = "disabled" | "paused" | "playing" | "stopped";

export const HOME_MOTION_TIMINGS = {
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
} as const;

export type MotionPolicyInput = {
  allowCompactAutoplay?: unknown;
  allowCompactContinuous?: boolean;
  documentVisible: unknown;
  focusWithin: unknown;
  hovered: unknown;
  intensity: unknown;
  pointer: unknown;
  prefersReducedMotion: unknown;
  profile: unknown;
  requestedAutoplay: unknown;
  sectionMotion: unknown;
  userStopped: unknown;
  windowClass: unknown;
};

export type ResolvedMotionPolicy = {
  autoplayState: MotionAutoplayState;
  capabilityTransitionMs: number;
  continuousState: MotionPlaybackState;
  durationScale: number;
  faqIndicatorTransitionMs: number;
  maxTranslationPx: number;
  motionEnabled: boolean;
  phraseRotationState: MotionPlaybackState;
  phraseTranslationPx: number;
  pointer: MotionPointer;
  profile: MotionProfile;
  scaleFrom: number;
  sectionMotion: MotionSectionPreset;
  solutionTabTransitionMs: number;
  spatialTransitions: boolean;
  windowClass: MotionWindowClass;
};

function allowlisted<Value extends string>(
  value: unknown,
  allowed: readonly Value[],
  fallback: Value
) {
  return typeof value === "string" && allowed.includes(value as Value)
    ? (value as Value)
    : fallback;
}

function boundedIntensity(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function rounded(value: number, precision = 0) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

export function motionWindowClassForWidth(width: number): MotionWindowClass {
  if (!Number.isFinite(width)) return "compact";
  if (width >= 1600) return "extraLarge";
  if (width >= 1200) return "large";
  if (width >= 840) return "expanded";
  if (width >= 600) return "medium";
  return "compact";
}

export function resolveMotionPolicy(input: MotionPolicyInput): ResolvedMotionPolicy {
  const profile = allowlisted(input.profile, motionProfiles, "off");
  const sectionMotion = allowlisted(input.sectionMotion, motionSectionPresets, "none");
  const windowClass = allowlisted(input.windowClass, motionWindowClasses, "compact");
  const pointer = allowlisted(input.pointer, motionPointers, "coarse");
  const prefersReducedMotion = input.prefersReducedMotion === true;
  const documentVisible = input.documentVisible === true;
  const hovered = input.hovered === true;
  const focusWithin = input.focusWithin === true;
  const userStopped = input.userStopped === true;
  const requestedAutoplay = input.requestedAutoplay === true;
  const allowCompactAutoplay = input.allowCompactAutoplay === true;
  const intensity = boundedIntensity(input.intensity) / 100;
  const motionEnabled =
    profile !== "off" && !prefersReducedMotion && sectionMotion !== "none" && intensity > 0;
  const profileFactor = profile === "subtle" ? 0.5 : profile === "off" ? 0 : 1;
  const windowFactor = windowClass === "compact" ? 0.25 : windowClass === "medium" ? 0.5 : 1;
  const amplitudeFactor = motionEnabled ? profileFactor * windowFactor * intensity : 0;
  const durationScale = motionEnabled ? (windowClass === "compact" ? 0.5 : 1) : 0;
  const maxTranslationPx = rounded(
    HOME_MOTION_TIMINGS.heroReveal.media.translateYPx * amplitudeFactor
  );
  const phraseTranslationPx = rounded(HOME_MOTION_TIMINGS.phrase.translateYPx * amplitudeFactor);
  const spatialTransitions = motionEnabled && amplitudeFactor > 0;

  const continuousEligible =
    motionEnabled &&
    (sectionMotion === "float" || sectionMotion === "reveal") &&
    (windowClass !== "compact" || input.allowCompactContinuous === true);
  const continuousState: MotionPlaybackState = !continuousEligible
    ? "disabled"
    : userStopped || !documentVisible
      ? "paused"
      : "running";

  const phraseRotationState: MotionPlaybackState = !motionEnabled
    ? "disabled"
    : userStopped || !documentVisible
      ? "paused"
      : "running";

  const autoplayEligible =
    motionEnabled &&
    (windowClass !== "compact" || allowCompactAutoplay) &&
    requestedAutoplay &&
    (sectionMotion === "slider" || sectionMotion === "interactive");
  const autoplayState: MotionAutoplayState = !autoplayEligible
    ? "disabled"
    : userStopped
      ? "stopped"
      : !documentVisible || focusWithin || (pointer === "fine" && hovered)
        ? "paused"
        : "playing";

  return {
    autoplayState,
    capabilityTransitionMs: rounded(HOME_MOTION_TIMINGS.capabilityTransitionMs * durationScale),
    continuousState,
    durationScale,
    faqIndicatorTransitionMs: rounded(HOME_MOTION_TIMINGS.solutionTabTransitionMs * durationScale),
    maxTranslationPx,
    motionEnabled,
    phraseRotationState,
    phraseTranslationPx,
    pointer,
    profile,
    scaleFrom: rounded(1 - (1 - HOME_MOTION_TIMINGS.phrase.scaleFrom) * amplitudeFactor, 3),
    sectionMotion,
    solutionTabTransitionMs: rounded(HOME_MOTION_TIMINGS.solutionTabTransitionMs * durationScale),
    spatialTransitions,
    windowClass
  };
}
