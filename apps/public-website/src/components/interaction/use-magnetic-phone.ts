"use client";

import { useEffect, type RefObject } from "react";

import { observeMagneticMotion } from "./observe-magnetic-motion";

export function useMagneticPhone(
  mediaRef: RefObject<HTMLDivElement | null>,
  container: string,
  enabled = true
) {
  useEffect(() => {
    const media = mediaRef.current;
    const section = media?.closest<HTMLElement>(container);
    if (!media || !section || !enabled) return;

    return observeMagneticMotion(({ bindPhone }) => bindPhone(media, section));
  }, [container, enabled, mediaRef]);
}
