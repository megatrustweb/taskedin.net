"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  capturePreviewAnchor,
  previewAnchorScrollTop,
  previewScrollUnchanged,
  resolvePreviewFocusClearance,
  resolvePreviewFocusTarget,
  type PreviewAnchor,
  type PreviewFocusRequest
} from "./preview-focus-request";
import type { PreviewWidgetLayout } from "./types";

type Layouts = Record<string, PreviewWidgetLayout>;
interface PendingAnchor {
  anchor: PreviewAnchor;
  scrollY: number;
  expiresAt?: number;
}

// The responsive renderer can report again as the new device layout and its images settle.
const settleWindowMs = 1200;

export function usePreviewScroll({
  stageRef,
  focusClearance,
  focusRequest,
  ready,
  width,
  zoom
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  focusClearance: number | null;
  focusRequest: PreviewFocusRequest | null;
  ready: boolean;
  width: number;
  zoom: number;
}) {
  const [measurement, setMeasurement] = useState({ height: 900, layouts: {} as Layouts, width });
  const pending = useRef<PendingAnchor | null>(null);
  const consumedFocusToken = useRef(0);
  const current = measurement.width === width;

  const receiveHeight = useCallback(
    (height: number, layouts: Layouts, reportedWidth?: number) => {
      // Posts queued before a quick second click belong to the previous device.
      if (reportedWidth !== undefined && reportedWidth !== width) return;
      setMeasurement({ height, layouts, width });
    },
    [width]
  );

  function rememberViewport() {
    const stage = stageRef.current;
    if (!ready || !stage || !current) return;
    const anchor = capturePreviewAnchor({
      layouts: measurement.layouts,
      frameTop: stage.getBoundingClientRect().top + stage.clientTop,
      toolbarBottom: focusClearance ?? 0,
      viewportBottom: window.innerHeight,
      focusedId: focusRequest?.sectionId,
      zoom
    });
    pending.current = anchor
      ? { anchor, scrollY: window.scrollY, expiresAt: performance.now() + settleWindowMs }
      : null;
  }

  useLayoutEffect(() => {
    const saved = pending.current;
    if (!saved) return;
    const stage = stageRef.current;
    if (
      !ready ||
      !stage ||
      (saved.expiresAt !== undefined && performance.now() > saved.expiresAt) ||
      (focusRequest && focusRequest.token > consumedFocusToken.current)
    ) {
      pending.current = null;
      return;
    }
    const maximum = document.documentElement.scrollHeight - window.innerHeight;
    if (!previewScrollUnchanged(saved.scrollY, window.scrollY, maximum)) {
      pending.current = null;
      return;
    }
    if (!current) {
      // Start the settling window at the first matching report, even on slower devices.
      saved.expiresAt = undefined;
      saved.scrollY = window.scrollY;
      return;
    }
    saved.expiresAt ??= performance.now() + settleWindowMs;
    const top = previewAnchorScrollTop(
      saved.anchor,
      measurement.layouts[saved.anchor.sectionId],
      window.scrollY + stage.getBoundingClientRect().top + stage.clientTop,
      zoom
    );
    if (top === null) return;
    const restore = () => {
      window.scrollTo({ behavior: "instant", top });
      saved.scrollY = window.scrollY;
    };
    // The browser may still expose the previous stage height here. For a deep
    // target on a taller device wait for the actual resize, even on a slow frame.
    const fullHeight = measurement.height * zoom;
    if (top <= maximum || stage.clientHeight + 1 >= fullHeight) return restore();
    const observer = new ResizeObserver(() => {
      if (stage.clientHeight + 1 < fullHeight) return;
      observer.disconnect();
      if (saved === pending.current && Math.abs(window.scrollY - saved.scrollY) <= 1) restore();
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [current, focusRequest, measurement, ready, stageRef, zoom]);

  useEffect(() => {
    const stage = stageRef.current;
    const offset = resolvePreviewFocusClearance(focusClearance ?? 0);
    if (!current || !stage || offset === null) return;
    const target = resolvePreviewFocusTarget({
      request: focusRequest,
      consumedToken: consumedFocusToken.current,
      layout: focusRequest ? measurement.layouts[focusRequest.sectionId] : undefined,
      stageDocumentTop: window.scrollY + stage.getBoundingClientRect().top,
      zoom,
      offset
    });
    if (!target) return;
    consumedFocusToken.current = target.token;
    window.scrollTo({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      top: target.top
    });
  }, [current, focusClearance, focusRequest, measurement, stageRef, zoom]);

  return { previewHeight: measurement.height, receiveHeight, rememberViewport };
}
