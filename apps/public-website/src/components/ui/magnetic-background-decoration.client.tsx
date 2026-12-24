"use client";

import { useEffect, useRef } from "react";

import { observeMagneticMotion } from "../interaction/observe-magnetic-motion";
import type { BackgroundDecorationPreset } from "./background-decoration";

export function MagneticBackgroundDecoration({
  preset,
  shapeCount
}: Readonly<{ preset: BackgroundDecorationPreset; shapeCount: number }>) {
  const decorationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const decoration = decorationRef.current;
    const shape = decoration?.querySelector<HTMLElement>(".background-decoration__shape");
    const section = decoration?.closest<HTMLElement>(".section-shell, .section-surface");
    if (!decoration || !shape || !section) return;

    return observeMagneticMotion(({ bindDecoration }) =>
      bindDecoration(decoration, shape, section)
    );
  }, []);

  return (
    <div
      aria-hidden="true"
      className="background-decoration"
      data-decoration={preset}
      data-interaction="magnetic-pointer"
      ref={decorationRef}
    >
      {Array.from({ length: shapeCount }, (_, index) => (
        <span className="background-decoration__shape" key={index} />
      ))}
    </div>
  );
}
