"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { HOME_MOTION_TIMINGS, type MotionSectionPreset } from "../../lib/motion-policy";
import { usePageEngagement } from "./page-engagement.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

const fourPhraseBoundaries = [0, 1500, 3500, 5500, 7500, 8000] as const;

export function phraseIndexAtElapsed(elapsed: number, count: number) {
  if (count <= 1 || !Number.isFinite(elapsed)) return 0;
  const cohortElapsed = Math.max(0, elapsed) % HOME_MOTION_TIMINGS.phrase.cohortMs;
  if (count === 4) {
    if (cohortElapsed < fourPhraseBoundaries[1]) return 0;
    if (cohortElapsed < fourPhraseBoundaries[2]) return 1;
    if (cohortElapsed < fourPhraseBoundaries[3]) return 2;
    if (cohortElapsed < fourPhraseBoundaries[4]) return 3;
    return 0;
  }
  return Math.min(count - 1, Math.floor((cohortElapsed / 7500) * count));
}

export function phraseRotationForTranslation(translationPx: number) {
  const bounded = Math.max(0, Math.min(HOME_MOTION_TIMINGS.phrase.translateYPx, translationPx));
  const degrees = Math.round((bounded / HOME_MOTION_TIMINGS.phrase.translateYPx) * 88);
  return { enter: degrees === 0 ? 0 : -degrees, exit: degrees };
}

export type PhraseEnhancementMode = "rotating" | "stable";
export type PhraseMotionState = "active" | "outgoing" | "stable" | "suppressed" | "upcoming";

export function phraseEnhancementMode(
  ready: boolean,
  rotationState: "disabled" | "paused" | "running",
  phraseCount: number,
  engaged: boolean
): PhraseEnhancementMode {
  if (!ready || !engaged) return "stable";
  if (rotationState === "disabled" || phraseCount <= 1) return "stable";
  return "rotating";
}

export function phraseMotionStates(
  activeIndex: number,
  previousIndex: number | null,
  count: number,
  mode: PhraseEnhancementMode
): PhraseMotionState[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => {
    if (mode === "stable") return index === activeIndex ? "stable" : "suppressed";
    if (index === activeIndex) return "active";
    if (index === previousIndex) return "outgoing";
    return "upcoming";
  });
}

export function RotatingPhrases({
  intensity,
  phrases,
  sectionMotion,
  widgetId
}: Readonly<{
  intensity: number;
  phrases: string[];
  sectionMotion: MotionSectionPreset;
  widgetId: string;
}>) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const elapsedRef = useRef(0);
  const engaged = usePageEngagement();
  const { policy, ready } = useMotionEnvironment({ intensity, sectionMotion });
  const mode = phraseEnhancementMode(ready, policy.phraseRotationState, phrases.length, engaged);

  useEffect(() => {
    if (!engaged || policy.phraseRotationState !== "running" || phrases.length <= 1) return;
    const startedAt = performance.now() - elapsedRef.current;
    let timeoutId = 0;
    const update = () => {
      const elapsed = performance.now() - startedAt;
      const nextIndex = phraseIndexAtElapsed(elapsed, phrases.length);
      setActiveIndex((current) => {
        if (current === nextIndex) return current;
        setPreviousIndex(current);
        return nextIndex;
      });
      const cohortElapsed = elapsed % HOME_MOTION_TIMINGS.phrase.cohortMs;
      const nextBoundary =
        phrases.length === 4
          ? (fourPhraseBoundaries.find((boundary) => boundary > cohortElapsed) ?? 8000)
          : Math.ceil(cohortElapsed / (7500 / phrases.length)) * (7500 / phrases.length);
      timeoutId = window.setTimeout(update, Math.max(16, nextBoundary - cohortElapsed));
    };
    update();
    return () => {
      elapsedRef.current = performance.now() - startedAt;
      window.clearTimeout(timeoutId);
    };
  }, [engaged, phrases.length, policy.phraseRotationState]);

  useEffect(() => {
    if (previousIndex === null) return;
    const timeoutId = window.setTimeout(
      () => setPreviousIndex(null),
      Math.max(1, HOME_MOTION_TIMINGS.phrase.transitionMs * policy.durationScale)
    );
    return () => window.clearTimeout(timeoutId);
  }, [policy.durationScale, previousIndex]);

  if (phrases.length === 0) return null;
  const phraseTranslationPx = ready
    ? policy.phraseTranslationPx
    : HOME_MOTION_TIMINGS.phrase.translateYPx;
  const rotation = phraseRotationForTranslation(phraseTranslationPx);
  const style = {
    "--phrase-enter-rotation": `${rotation.enter}deg`,
    "--phrase-enter-translation": `${-phraseTranslationPx}px`,
    "--phrase-exit-rotation": `${rotation.exit}deg`,
    "--phrase-scale-from": policy.scaleFrom,
    "--phrase-translation": `${phraseTranslationPx}px`,
    "--phrase-transition-ms": `${HOME_MOTION_TIMINGS.phrase.transitionMs * policy.durationScale}ms`
  } as CSSProperties;
  const states = phraseMotionStates(activeIndex, previousIndex, phrases.length, mode);
  const rotating = mode === "rotating";

  return (
    <span
      className="home-rotating-phrases"
      data-phrases-mode={mode}
      data-rotating-phrases={widgetId}
      style={style}
    >
      <span
        className="home-rotating-phrases__live"
        aria-live={
          engaged && rotating && policy.phraseRotationState === "running" ? "polite" : "off"
        }
        aria-atomic="true"
      >
        {rotating ? phrases[activeIndex] : null}
      </span>
      <span className="home-rotating-phrases__visual" aria-hidden={rotating ? "true" : undefined}>
        {phrases.map((phrase, index) => (
          <span
            className="home-rotating-phrases__phrase"
            data-phrase-state={states[index]}
            key={`${phrase}-${index}`}
          >
            {phrase}
          </span>
        ))}
      </span>
    </span>
  );
}
