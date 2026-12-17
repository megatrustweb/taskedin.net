"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";

import {
  fixedToolbarOffsets,
  resolveFixedToolbarState,
  resolveFixedToolbarTop,
  type FixedToolbarState
} from "./fixed-toolbar-state";

const initialState: FixedToolbarState = { mode: "flow", height: 0 };

function pixelValue(styles: CSSStyleDeclaration, property: string): number {
  const value = Number.parseFloat(styles.getPropertyValue(property));
  return Number.isFinite(value) ? value : 0;
}

function sameState(current: FixedToolbarState, next: FixedToolbarState): boolean {
  if (current.mode !== next.mode || current.height !== next.height) return false;
  if (current.mode !== "fixed" || next.mode !== "fixed") return true;
  return current.left === next.left && current.top === next.top && current.width === next.width;
}

export function useFixedEditorToolbar(boundaryRef: RefObject<HTMLElement | null>): {
  focusClearance: number | null;
  mode: FixedToolbarState["mode"];
  placeholderStyle: CSSProperties;
  toolbarRef: RefObject<HTMLDivElement | null>;
  toolbarStyle: CSSProperties;
} {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<FixedToolbarState>(initialState);
  const [focusClearance, setFocusClearance] = useState<number | null>(null);

  useEffect(() => {
    const boundary = boundaryRef.current;
    const toolbar = toolbarRef.current;
    const container = toolbar?.parentElement;
    if (!boundary || !toolbar || !container) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const containerRect = container.getBoundingClientRect();
      const toolbarRect = toolbar.getBoundingClientRect();
      const styles = getComputedStyle(boundary);
      const offsetTop = resolveFixedToolbarTop({
        adminHeaderHeight: pixelValue(styles, "--admin-header-height")
      });
      const next = resolveFixedToolbarState({
        boundaryBottom: containerRect.bottom,
        boundaryTop: containerRect.top,
        containerLeft: containerRect.left,
        containerWidth: containerRect.width,
        offsetTop,
        toolbarHeight: toolbarRect.height
      });
      const offsets = fixedToolbarOffsets(offsetTop, toolbarRect.height);
      boundary.style.setProperty("--visual-editor-toolbar-top", `${offsets.top}px`);
      boundary.style.setProperty("--visual-editor-toolbar-bottom", `${offsets.bottom}px`);
      boundary.style.setProperty("--visual-editor-fixed-offset", `${offsets.bottom}px`);
      setFocusClearance((current) => (current === offsets.bottom ? current : offsets.bottom));
      setState((current) => (sameState(current, next) ? current : next));
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    };
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(boundary);
    resizeObserver.observe(container);
    resizeObserver.observe(toolbar);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.visualViewport?.addEventListener("resize", schedule);
    schedule();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      boundary.style.removeProperty("--visual-editor-toolbar-top");
      boundary.style.removeProperty("--visual-editor-toolbar-bottom");
      boundary.style.removeProperty("--visual-editor-fixed-offset");
    };
  }, [boundaryRef]);

  const placeholderStyle = useMemo<CSSProperties>(
    () => (state.mode === "flow" ? {} : { blockSize: state.height }),
    [state]
  );
  const toolbarStyle = useMemo<CSSProperties>(() => {
    if (state.mode === "fixed") {
      return {
        left: state.left,
        position: "fixed",
        top: state.top,
        width: state.width
      };
    }
    if (state.mode === "bounded") {
      return {
        insetBlockEnd: 0,
        insetInlineStart: 0,
        position: "absolute",
        width: "100%"
      };
    }
    return {};
  }, [state]);

  return { focusClearance, mode: state.mode, placeholderStyle, toolbarRef, toolbarStyle };
}
