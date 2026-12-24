"use client";

import { useEffect, type ReactNode } from "react";
import { useLoopVisibility } from "./use-loop-visibility.client";

import { observeMagneticMotion } from "./observe-magnetic-motion";

export function MagneticAction({ children }: Readonly<{ children: ReactNode }>) {
  const { ref: rootRef, inViewport } = useLoopVisibility<HTMLSpanElement>();

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !inViewport) return;

    return observeMagneticMotion(({ bindAction }) => bindAction(root));
  }, [inViewport, rootRef]);

  return (
    <span className="features-wheel-card__magnetic-action" ref={rootRef}>
      {children}
    </span>
  );
}
