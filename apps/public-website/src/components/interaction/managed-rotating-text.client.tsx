"use client";

import {
  managedRotatingTextAtStep,
  TASKEDIN_ROTATION_STEP_MS,
  type ManagedRotatingTextSegment
} from "@taskedin/shared-types-validation/managed-rotating-text";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { HOME_MOTION_TIMINGS, type MotionSectionPreset } from "../../lib/motion-policy";
import { phraseRotationForTranslation } from "./rotating-phrases.client";
import { useHeroMotionScope } from "./hero-motion-scope.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { useLoopVisibility } from "./use-loop-visibility.client";

type RotationSegmentProps = {
  activeStep: number;
  highlighted?: true;
  mode: "rotating" | "stable";
  options: string[];
  previousStep: number | null;
};

function RotationSegment({
  activeStep,
  highlighted,
  mode,
  options,
  previousStep
}: RotationSegmentProps) {
  const activeIndex = activeStep % options.length;
  const previousIndex = previousStep === null ? null : previousStep % options.length;
  const activeText = options[activeIndex] ?? "";
  const measureRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;
    if (typeof ResizeObserver === "undefined") {
      setWidth(Math.ceil(measure.getBoundingClientRect().width));
      return;
    }
    // Keep the in-flow SSR phrase until the first layout. Use untransformed widths
    // so an outline, zoom or entrance animation cannot distort the next transition.
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(Math.ceil(entry.contentRect.width));
    });
    observer.observe(measure);
    return () => observer.disconnect();
  }, [activeText]);

  const style = width ? ({ "--managed-rotation-width": `${width}px` } as CSSProperties) : undefined;
  const showOutgoing =
    mode === "rotating" && previousIndex !== null && previousIndex !== activeIndex;

  return (
    <span
      className={`cms-managed-text__rotation${highlighted ? " cms-managed-text__highlight" : ""}`}
      data-managed-rotation-measured={width !== null}
      style={style}
    >
      <span aria-hidden="true" className="cms-managed-text__measure" ref={measureRef}>
        {activeText}
      </span>
      {showOutgoing ? (
        <span
          className="cms-managed-text__phrase"
          data-managed-phrase-state="outgoing"
          key={`outgoing-${previousStep}-${previousIndex}`}
        >
          {options[previousIndex]}
        </span>
      ) : null}
      <span
        className="cms-managed-text__phrase"
        data-managed-phrase-state={
          mode === "rotating" && previousStep !== null ? "active" : "stable"
        }
        key={`${activeStep}-${activeIndex}`}
      >
        {activeText}
      </span>
    </span>
  );
}

export function ManagedRotatingTextClient({
  intensity,
  sectionMotion,
  segments
}: Readonly<{
  intensity: number;
  sectionMotion: MotionSectionPreset;
  segments: ManagedRotatingTextSegment[];
}>) {
  const [{ activeStep, previousStep }, setStepState] = useState({
    activeStep: 0,
    previousStep: null as number | null
  });
  const rotationRunning = useRef(false);
  const { userStopped } = useHeroMotionScope();
  const { inViewport, ref } = useLoopVisibility<HTMLSpanElement>();
  const { policy, ready } = useMotionEnvironment({
    inViewport,
    intensity,
    sectionMotion,
    userStopped
  });
  const mode = ready && policy.phraseRotationState !== "disabled" ? "rotating" : "stable";
  const transitionMs = Math.max(
    1,
    HOME_MOTION_TIMINGS.phrase.transitionMs * Math.max(policy.durationScale, 0.5)
  );

  useEffect(() => {
    if (policy.phraseRotationState !== "running") {
      rotationRunning.current = false;
      return;
    }
    const advance = () =>
      setStepState((current) => ({
        activeStep: current.activeStep + 1,
        previousStep: current.activeStep
      }));
    if (!rotationRunning.current) {
      rotationRunning.current = true;
      advance();
    }
    const intervalId = window.setInterval(advance, TASKEDIN_ROTATION_STEP_MS);
    return () => window.clearInterval(intervalId);
  }, [policy.phraseRotationState]);

  useEffect(() => {
    if (policy.phraseRotationState !== "disabled") return;
    setStepState((step) =>
      step.activeStep === 0 && step.previousStep === null
        ? step
        : { activeStep: 0, previousStep: null }
    );
  }, [policy.phraseRotationState]);

  useEffect(() => {
    if (previousStep === null) return;
    const timeoutId = window.setTimeout(
      () => setStepState((current) => ({ ...current, previousStep: null })),
      transitionMs
    );
    return () => window.clearTimeout(timeoutId);
  }, [previousStep, transitionMs]);

  const translation = ready ? policy.phraseTranslationPx : 0;
  const rotation = phraseRotationForTranslation(translation);
  const style = {
    "--managed-phrase-enter-rotation": `${rotation.enter}deg`,
    "--managed-phrase-enter-y": `${-translation}px`,
    "--managed-phrase-exit-rotation": `${rotation.exit}deg`,
    "--managed-phrase-exit-y": `${translation}px`,
    "--managed-phrase-scale-from": policy.scaleFrom,
    "--managed-phrase-transition-ms": `${transitionMs}ms`
  } as CSSProperties;

  return (
    <span className="cms-managed-text" data-managed-text-mode={mode} ref={ref} style={style}>
      <span className="sr-only">{managedRotatingTextAtStep({ segments })}</span>
      <span aria-hidden="true" className="cms-managed-text__visual">
        {segments.map((segment, index) =>
          segment.kind === "static" ? (
            <span
              className={`cms-managed-text__static${
                segment.highlighted ? " cms-managed-text__highlight" : ""
              }`}
              key={`static-${index}`}
            >
              {segment.text}
            </span>
          ) : (
            <RotationSegment
              activeStep={activeStep}
              highlighted={segment.highlighted}
              key={`rotation-${index}`}
              mode={mode}
              options={segment.options}
              previousStep={previousStep}
            />
          )
        )}
      </span>
    </span>
  );
}
