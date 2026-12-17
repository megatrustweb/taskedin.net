import type { ReactNode } from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { initialHeroMotionStyle } from "./motion-boundary-style";

export function MotionBoundary({
  children,
  id,
  immediateEntrance = false,
  intensity,
  paintHero = false,
  replayOnScroll = false,
  sectionMotion,
  stagedEntrance = false
}: Readonly<{
  children: ReactNode;
  id: string;
  immediateEntrance?: boolean;
  intensity: number;
  paintHero?: boolean;
  replayOnScroll?: boolean;
  sectionMotion: MotionSectionPreset;
  stagedEntrance?: boolean;
}>) {
  const staged = immediateEntrance && stagedEntrance;
  const early = staged && paintHero && sectionMotion !== "none" && intensity > 0;
  const initialState = early ? "hero-revealed" : staged ? "hero-prepared" : "visible";

  return (
    <div
      data-motion-boundary={id}
      data-motion-config={`${intensity}:${sectionMotion}`}
      data-motion-direction="down"
      data-motion-enhanced={early ? "true" : undefined}
      data-motion-entrance={immediateEntrance ? "immediate" : "deferred"}
      data-motion-replay={replayOnScroll ? "true" : "false"}
      data-motion-staged={stagedEntrance ? "true" : "false"}
      data-motion-state={initialState}
      style={early ? initialHeroMotionStyle(intensity) : undefined}
    >
      {children}
    </div>
  );
}
