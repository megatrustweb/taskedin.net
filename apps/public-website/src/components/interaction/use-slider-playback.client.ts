"use client";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";

export type SliderPauses = { pauseOnHover?: boolean; pauseOnHold?: boolean };

// A press is transient. Listen on the owning window so a release outside the
// rail clears it too, without stealing capture from dragging links and cards.
export function useSliderHold(enabled: boolean) {
  const [held, setHeld] = useState(false);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  function onPointerDownCapture(event: PointerEvent<HTMLElement>) {
    if (!enabled || !event.isPrimary || event.button !== 0) return;
    const view = event.currentTarget.ownerDocument.defaultView;
    if (!view) return;
    release.current?.();
    const pointer = event.pointerId;
    const finish = (e: globalThis.PointerEvent | Event) => {
      if ("pointerId" in e && e.pointerId !== pointer) return;
      release.current?.();
      setHeld(false);
    };
    release.current = () => {
      view.removeEventListener("pointerup", finish, true);
      view.removeEventListener("pointercancel", finish, true);
      view.removeEventListener("blur", finish);
      release.current = null;
    };
    view.addEventListener("pointerup", finish, true);
    view.addEventListener("pointercancel", finish, true);
    view.addEventListener("blur", finish);
    setHeld(true);
  }
  return { held: enabled && held, onPointerDownCapture };
}

// Suspend against a monotonic deadline. If a smooth scroll has already begun,
// pausing that scroll must not start a second advance on pointer release.
export function startSliderCountdown(delay: number, advance: () => void) {
  const started = performance.now();
  let advanced = false;
  const timer = setTimeout(() => {
    advanced = true;
    advance();
  }, delay);
  return () => {
    clearTimeout(timer);
    return advanced ? undefined : Math.max(0, delay - (performance.now() - started));
  };
}

// Re-arm only on a new selection or timing change. Hover, hold, keyboard
// focus, viewport and document visibility all suspend the same deadline.
export function useSliderClock(
  cycle: string,
  delay: number,
  playing: boolean,
  advance: () => void
) {
  const tick = useEffectEvent(advance);
  const remaining = useRef(delay);
  useEffect(() => {
    remaining.current = delay;
  }, [cycle, delay]);
  useEffect(() => {
    if (!playing) return;
    const suspend = startSliderCountdown(remaining.current, () => tick());
    return () => {
      remaining.current = suspend() ?? delay;
    };
  }, [cycle, delay, playing]);
}
