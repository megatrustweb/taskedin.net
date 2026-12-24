"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

type MotionPoint = { x: number; y: number };

function setOrbitMotion(element: HTMLElement, scene: MotionPoint, hub: MotionPoint) {
  element.style.setProperty("--integrations-scene-x", `${scene.x.toFixed(2)}px`);
  element.style.setProperty("--integrations-scene-y", `${scene.y.toFixed(2)}px`);
  element.style.setProperty("--integrations-hub-x", `${hub.x.toFixed(2)}px`);
  element.style.setProperty("--integrations-hub-y", `${hub.y.toFixed(2)}px`);
}

export function IntegrationOrbit({
  children,
  intensity,
  sectionMotion
}: Readonly<{
  children: ReactNode;
  intensity: number;
  sectionMotion: MotionSectionPreset;
}>) {
  const { inViewport, ref } = useLoopVisibility<HTMLDivElement>();
  const targetRef = useRef<MotionPoint>({ x: 0, y: 0 });
  const currentRef = useRef<MotionPoint>({ x: 0, y: 0 });
  const scheduleRef = useRef<(() => void) | null>(null);
  const { policy, ready } = useMotionEnvironment({
    allowCompactAutoplay: true,
    allowCompactContinuous: true,
    autoplay: true,
    inViewport,
    intensity,
    sectionMotion
  });
  const pointerEnabled = ready && inViewport && policy.motionEnabled && policy.pointer === "fine";
  const running =
    ready && (policy.autoplayState === "playing" || policy.continuousState === "running");

  useEffect(() => {
    const element = ref.current;
    if (!element || !pointerEnabled) {
      targetRef.current = { x: 0, y: 0 };
      currentRef.current = { x: 0, y: 0 };
      if (element) setOrbitMotion(element, currentRef.current, currentRef.current);
      return;
    }

    let animationFrame = 0;
    const animate = () => {
      animationFrame = 0;
      const current = currentRef.current;
      const target = targetRef.current;
      const settled = Math.hypot(target.x - current.x, target.y - current.y) < 0.02;
      current.x = settled ? target.x : current.x + (target.x - current.x) * 0.085;
      current.y = settled ? target.y : current.y + (target.y - current.y) * 0.085;
      setOrbitMotion(element, current, { x: current.x * 1.55, y: current.y * 1.55 });
      if (!settled) animationFrame = window.requestAnimationFrame(animate);
    };
    scheduleRef.current = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
    };
    return () => {
      scheduleRef.current = null;
      window.cancelAnimationFrame(animationFrame);
    };
  }, [pointerEnabled, ref]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointerEnabled) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const normalizedX = (event.clientX - bounds.left) / Math.max(1, bounds.width) - 0.5;
    const normalizedY = (event.clientY - bounds.top) / Math.max(1, bounds.height) - 0.5;
    targetRef.current = { x: normalizedX * 18, y: normalizedY * 18 };
    scheduleRef.current?.();
  };

  const resetPointer = () => {
    targetRef.current = { x: 0, y: 0 };
    scheduleRef.current?.();
  };

  return (
    <div
      className="home-integrations__motion"
      data-orbit-pointer={pointerEnabled ? "enabled" : "disabled"}
      data-orbit-state={running ? "running" : "static"}
      onPointerLeave={resetPointer}
      onPointerMove={handlePointerMove}
      ref={ref}
    >
      {children}
    </div>
  );
}
