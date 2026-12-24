"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { useSliderClock } from "./use-slider-playback.client";
import { carouselAutoplayInterval, type CarouselSelectionSource } from "./carousel-navigation";
import type { connectCarouselRail } from "./carousel-rail";

// Let the incoming panel expand, then start closing and scrolling together.
const PANEL_MS = 300;
type Step = {
  target: number;
  closeCurrent: boolean;
  from: number;
  source: CarouselSelectionSource;
};
export function useCapabilityCycle(
  controller: RefObject<ReturnType<typeof connectCarouselRail> | null>,
  active: number,
  enabled: boolean,
  interval: number
) {
  const [step, setStep] = useState<Step | null>(null);
  const [revision, setRevision] = useState(0);
  const interrupt = useCallback(() => {
    setStep(null);
    setRevision((current) => current + 1);
  }, []);
  function move(target: number, behavior: ScrollBehavior) {
    const rail = controller.current;
    if (!rail) return;
    if (behavior !== "smooth" || target === rail.index) {
      interrupt();
      rail.navigate(target, behavior, "manual");
      return;
    }
    setStep({ from: active, target, closeCurrent: false, source: "manual" });
  }

  const cycle = `${active}:${revision}`;
  useEffect(() => {
    if (step && step.from !== active) interrupt();
  }, [active, step, interrupt]);
  useSliderClock(cycle, carouselAutoplayInterval(interval) - PANEL_MS, enabled && !step, () => {
    const rail = controller.current;
    if (rail)
      setStep({ from: active, target: rail.index + 1, closeCurrent: false, source: "autoplay" });
  });
  useSliderClock(
    `${cycle}:${step?.target}`,
    PANEL_MS,
    Boolean(step && !step.closeCurrent && (enabled || step.source === "manual")),
    () => {
      const rail = controller.current;
      if (!rail || !step || step.from !== active) return;
      setStep({ ...step, closeCurrent: true });
      rail.navigate(step.target, "smooth", step.source);
    }
  );
  return { step: step?.from === active ? step : null, move, interrupt };
}
