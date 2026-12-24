"use client";

import {
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent
} from "react";

import { pointerBorderGlowOpacity, pointerGlowPosition } from "./pointer-border-glow";

const MOUSE_DRAG_THRESHOLD_PX = 6;
const CARD_BORDER_GLOW_EDGE_SENSITIVITY = 112;

export function useCarouselPointer({
  draggable,
  onDragEnd,
  dragPosition,
  onPointerStart,
  pointerGlow
}: Readonly<{
  draggable: boolean;
  onDragEnd: () => void;
  dragPosition?: (left: number) => number;
  onPointerStart: () => void;
  pointerGlow: boolean;
}>) {
  const dragRef = useRef({ active: false, moved: false, startScrollLeft: 0, startX: 0 });
  const glowCardRef = useRef<HTMLElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    onPointerStart();
    if (!draggable || event.pointerType !== "mouse" || event.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startScrollLeft: event.currentTarget.scrollLeft,
      startX: event.clientX
    };
    // The browser sends the click to the capture owner. Keep links and summaries clickable
    // while their pointer moves still bubble to the rail for drag handling.
    const owner = (event.target as Element).closest("a[href],summary") ?? event.currentTarget;
    owner.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const clearPointerGlow = () => {
    glowCardRef.current?.style.setProperty("--carousel-card-glow-opacity", "0");
    glowCardRef.current = null;
  };
  const updatePointerGlow = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerGlow) {
      clearPointerGlow();
      return;
    }
    const target = (event.target as Element).closest<HTMLElement>(".home-card, .home-feature-card");
    if (!target || !event.currentTarget.contains(target)) {
      clearPointerGlow();
      return;
    }
    if (glowCardRef.current && glowCardRef.current !== target) {
      glowCardRef.current.style.setProperty("--carousel-card-glow-opacity", "0");
    }
    glowCardRef.current = target;
    const bounds = target.getBoundingClientRect();
    const { x, y } = pointerGlowPosition(event.clientX, event.clientY, bounds);
    const opacity = pointerBorderGlowOpacity(
      event.clientX,
      event.clientY,
      bounds,
      CARD_BORDER_GLOW_EDGE_SENSITIVITY
    );
    target.style.setProperty("--carousel-card-glow-x", `${x}px`);
    target.style.setProperty("--carousel-card-glow-y", `${y}px`);
    target.style.setProperty("--carousel-card-glow-opacity", opacity.toFixed(3));
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) {
      updatePointerGlow(event);
      return;
    }
    const delta = event.clientX - dragRef.current.startX;
    if (Math.abs(delta) >= MOUSE_DRAG_THRESHOLD_PX) dragRef.current.moved = true;
    if (!dragRef.current.moved) return;
    const left = dragRef.current.startScrollLeft - delta;
    event.currentTarget.scrollLeft = dragPosition?.(left) ?? left;
  };
  const finishPointerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    const owner = event.target as Element;
    if (owner.hasPointerCapture(event.pointerId)) owner.releasePointerCapture(event.pointerId);
    setDragging(false);
    onDragEnd();
  };
  const suppressDraggedClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.moved) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current.moved = false;
  };

  return {
    clearPointerGlow,
    dragging,
    finishPointerDrag,
    isDragging: () => dragRef.current.active,
    onPointerDown,
    onPointerMove,
    suppressDraggedClick
  };
}
