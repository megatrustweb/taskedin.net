"use client";

import { useEffect, type RefObject } from "react";

const focusableSelector =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function nextFocusIndex(currentIndex: number, itemCount: number, reverse: boolean) {
  if (itemCount <= 0) return -1;
  return reverse ? (currentIndex - 1 + itemCount) % itemCount : (currentIndex + 1) % itemCount;
}

export function preferredInitialFocus(
  preferred: HTMLElement | null,
  focusable: readonly HTMLElement[]
) {
  return preferred ?? focusable[0] ?? null;
}

export interface UseFocusTrapOptions {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onEscape: () => void;
  initialFocusRef?: RefObject<HTMLElement | null>;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  lockBodyScroll: boolean;
}

export function useFocusTrap({
  active,
  containerRef,
  initialFocusRef,
  onEscape,
  restoreFocusRef,
  lockBodyScroll
}: UseFocusTrapOptions) {
  useEffect(() => {
    if (!active) return;

    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;

    function getFocusableElements() {
      return Array.from(container?.querySelectorAll<HTMLElement>(focusableSelector) ?? []).filter(
        (element) =>
          !element.hasAttribute("aria-hidden") &&
          element.getClientRects().length > 0 &&
          window.getComputedStyle(element).visibility !== "hidden"
      );
    }

    preferredInitialFocus(initialFocusRef?.current ?? null, getFocusableElements())?.focus();
    if (lockBodyScroll) document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onEscape();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const activeIndex = focusable.indexOf(document.activeElement as HTMLElement);
      const normalizedIndex = activeIndex < 0 ? (event.shiftKey ? 0 : -1) : activeIndex;
      const nextIndex = nextFocusIndex(normalizedIndex, focusable.length, event.shiftKey);
      event.preventDefault();
      focusable[nextIndex]?.focus();
    }

    container.addEventListener("keydown", handleKeyDown);

    return () => {
      container.removeEventListener("keydown", handleKeyDown);
      if (lockBodyScroll) document.body.style.overflow = previousOverflow;
      (restoreFocusRef?.current ?? previouslyFocused)?.focus();
    };
  }, [active, containerRef, initialFocusRef, lockBodyScroll, onEscape, restoreFocusRef]);
}
