"use client";

import { useEffect, useRef, useState } from "react";

import { useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { ANTIGRAVITY_PARTICLE_COUNTS } from "./particle-settings";
import { deferCanvas } from "./defer-canvas";

export function AntigravityBackground({ intensity = 44 }: Readonly<{ intensity?: number }>) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { inViewport } = useLoopVisibility<HTMLDivElement>(hostRef);
  const { policy, ready } = useMotionEnvironment({
    allowCompactAutoplay: true,
    autoplay: true,
    inViewport,
    intensity,
    sectionMotion: "interactive"
  });
  const running = ready && policy.autoplayState === "playing";
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas || !running) return;
    return deferCanvas(
      () => import("./antigravity-canvas"),
      ({ mountAntigravityCanvas }) =>
        mountAntigravityCanvas(host, canvas, policy.pointer === "fine", intensity, setPainted)
    );
  }, [intensity, policy.pointer, running]);

  return (
    <div
      aria-hidden="true"
      className="background-decoration taskedin-antigravity-background"
      data-antigravity-count={ANTIGRAVITY_PARTICLE_COUNTS.compact}
      data-antigravity-density="compact"
      data-antigravity-pointer="idle"
      data-antigravity-state={running && painted ? "running" : "static"}
      ref={hostRef}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}
