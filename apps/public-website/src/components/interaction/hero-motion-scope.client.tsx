"use client";

import { Pause, Play } from "lucide-react";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import type { SupportedLanguage } from "../../lib/types";
import { heroMotionLabels } from "./interaction-labels";
import { useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

type HeroMotionContextValue = {
  inViewport: boolean;
  userStopped: boolean;
};

const defaultHeroMotionContext: HeroMotionContextValue = {
  inViewport: true,
  userStopped: false
};

const HeroMotionContext = createContext(defaultHeroMotionContext);

export function nextHeroMotionStopped(current: boolean) {
  return !current;
}

export function useHeroMotionScope() {
  return useContext(HeroMotionContext);
}

export function HeroMotionScope({
  children,
  intensity,
  language,
  sectionMotion
}: Readonly<{
  children: ReactNode;
  intensity: number;
  language: SupportedLanguage;
  sectionMotion: MotionSectionPreset;
}>) {
  const [userStopped, setUserStopped] = useState(false);
  const { inViewport, ref } = useLoopVisibility<HTMLSpanElement>();
  const { policy, ready } = useMotionEnvironment({
    inViewport,
    intensity,
    sectionMotion,
    userStopped
  });
  const labels = heroMotionLabels(language);
  const context = useMemo(() => ({ inViewport, userStopped }), [inViewport, userStopped]);
  const label = userStopped ? labels.resume : labels.pause;
  const state = userStopped ? "stopped" : policy.continuousState;

  return (
    <HeroMotionContext.Provider value={context}>
      <span
        aria-hidden="true"
        className="home-hero__motion-sentinel"
        data-hero-motion-state={state}
        ref={ref}
      />
      {children}
      <button
        aria-label={label}
        aria-pressed={userStopped}
        className="home-hero__motion-toggle"
        data-hero-motion-action={userStopped ? "resume" : "pause"}
        hidden={!ready || !policy.motionEnabled}
        onClick={() => setUserStopped(nextHeroMotionStopped)}
        title={label}
        type="button"
      >
        {userStopped ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      </button>
    </HeroMotionContext.Provider>
  );
}
