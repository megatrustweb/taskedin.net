import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import type { AdminDirection } from "../../../i18n/admin-locale";

const minimumSidebarWidth = 300;
const maximumSidebarWidth = 620;
const minimumCanvasWidth = 360;

export function sidebarWidthDeltaForKey(direction: AdminDirection, key: string, step: number) {
  if (key === "ArrowLeft") return direction === "rtl" ? -step : step;
  if (key === "ArrowRight") return direction === "rtl" ? step : -step;
  return 0;
}

export function sidebarWidthDeltaForPointer(
  direction: AdminDirection,
  startX: number,
  currentX: number
) {
  return direction === "rtl" ? currentX - startX : startX - currentX;
}

export function useResizableSidebar(sidebarOpen: boolean, direction: AdminDirection = "ltr") {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const resizeRef = useRef<{ pointerId: number; startWidth: number; startX: number } | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(390);

  function sidebarBounds() {
    const workspaceWidth = workspaceRef.current?.getBoundingClientRect().width;
    const responsiveMaximum = workspaceWidth
      ? Math.max(minimumSidebarWidth, workspaceWidth - minimumCanvasWidth)
      : maximumSidebarWidth;
    return {
      maximum: Math.min(maximumSidebarWidth, responsiveMaximum),
      minimum: minimumSidebarWidth
    };
  }

  function setBoundedSidebarWidth(nextWidth: number) {
    const bounds = sidebarBounds();
    setSidebarWidth(Math.min(bounds.maximum, Math.max(bounds.minimum, Math.round(nextWidth))));
  }

  function startResize(event: PointerEvent<HTMLDivElement>) {
    if (window.innerWidth < 840 || !sidebarOpen) return;
    resizeRef.current = {
      pointerId: event.pointerId,
      startWidth: sidebarWidth,
      startX: event.clientX
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.classList.add("is-resizing-visual-sidebar");
  }

  function resize(event: PointerEvent<HTMLDivElement>) {
    const current = resizeRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    setBoundedSidebarWidth(
      current.startWidth + sidebarWidthDeltaForPointer(direction, current.startX, event.clientX)
    );
  }

  function stopResize(event: PointerEvent<HTMLDivElement>) {
    if (resizeRef.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resizeRef.current = null;
    document.body.classList.remove("is-resizing-visual-sidebar");
  }

  function resizeWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 32 : 16;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      setBoundedSidebarWidth(sidebarWidth + sidebarWidthDeltaForKey(direction, event.key, step));
    } else if (event.key === "Home") setBoundedSidebarWidth(minimumSidebarWidth);
    else if (event.key === "End") setBoundedSidebarWidth(sidebarBounds().maximum);
    else return;
    event.preventDefault();
  }

  useEffect(
    () => () => {
      document.body.classList.remove("is-resizing-visual-sidebar");
    },
    []
  );

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace || typeof ResizeObserver === "undefined") return;
    const clampToWorkspace = () => {
      const bounds = sidebarBounds();
      setSidebarWidth((current) => Math.min(bounds.maximum, Math.max(bounds.minimum, current)));
    };
    const observer = new ResizeObserver(clampToWorkspace);
    observer.observe(workspace);
    clampToWorkspace();
    return () => observer.disconnect();
  }, []);

  return {
    minimumWidth: minimumSidebarWidth,
    resize,
    resizeWithKeyboard,
    sidebarBounds,
    sidebarWidth,
    startResize,
    stopResize,
    workspaceRef
  };
}
