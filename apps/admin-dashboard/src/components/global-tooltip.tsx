"use client";

import { createPortal } from "react-dom";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode
} from "react";

type TooltipPlacement = "left" | "right" | "top";
export type TooltipInteraction =
  | "activate"
  | "blur"
  | "escape"
  | "focus"
  | "hover-enter"
  | "hover-leave";

interface TooltipPosition {
  left: number;
  top: number;
}

const viewportGap = 8;
const triggerGap = 8;
const tooltipOpened = "taskedin:tooltip-opened";

export function reduceTooltipInteraction(_open: boolean, interaction: TooltipInteraction): boolean {
  return interaction === "focus" || interaction === "hover-enter";
}

function eventAnchor(target: EventTarget | null, fallback: HTMLElement | null) {
  if (target instanceof Element) {
    return (
      target.closest<HTMLElement>("button, a, [tabindex]") ??
      target.closest<HTMLElement>("[data-tooltip-anchor]") ??
      fallback
    );
  }
  return fallback;
}

export function GlobalTooltip({
  children,
  content,
  disabled = false,
  placement = "top"
}: Readonly<{
  children: ReactNode;
  content: ReactNode;
  disabled?: boolean;
  placement?: TooltipPlacement;
}>) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition | null>(null);

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    const tooltip = tooltipRef.current;
    if (!anchor || !tooltip) return;

    const anchorRect = anchor.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    let left: number;
    let top: number;

    if (placement === "right" || placement === "left") {
      left =
        placement === "right"
          ? anchorRect.right + triggerGap
          : anchorRect.left - tooltipRect.width - triggerGap;
      if (left + tooltipRect.width > window.innerWidth - viewportGap) {
        left = anchorRect.left - tooltipRect.width - triggerGap;
      } else if (left < viewportGap) {
        left = anchorRect.right + triggerGap;
      }
      top = anchorRect.top + (anchorRect.height - tooltipRect.height) / 2;
    } else {
      left = anchorRect.left + (anchorRect.width - tooltipRect.width) / 2;
      top = anchorRect.top - tooltipRect.height - triggerGap;
      if (top < viewportGap) top = anchorRect.bottom + triggerGap;
    }

    setPosition({
      left: Math.max(
        viewportGap,
        Math.min(left, window.innerWidth - tooltipRect.width - viewportGap)
      ),
      top: Math.max(
        viewportGap,
        Math.min(top, window.innerHeight - tooltipRect.height - viewportGap)
      )
    });
  }, [placement]);

  useLayoutEffect(() => {
    if (!open || disabled) {
      setPosition(null);
      return;
    }
    // A hovered neighbour takes over from a keyboard-focused trigger.
    const dismiss = () => setOpen(false);
    window.dispatchEvent(new Event(tooltipOpened));
    window.addEventListener(tooltipOpened, dismiss);
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener(tooltipOpened, dismiss);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [disabled, open, updatePosition]);

  function show(target: EventTarget | null) {
    if (disabled) return;
    anchorRef.current = eventAnchor(
      target,
      triggerRef.current?.firstElementChild as HTMLElement | null
    );
    setOpen((current) => reduceTooltipInteraction(current, "hover-enter"));
  }

  function hide(interaction: Exclude<TooltipInteraction, "focus" | "hover-enter">) {
    setOpen((current) => reduceTooltipInteraction(current, interaction));
  }

  function handleBlur(event: FocusEvent<HTMLSpanElement>) {
    if (event.relatedTarget instanceof Node && triggerRef.current?.contains(event.relatedTarget)) {
      return;
    }
    hide("blur");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    if (event.key === "Escape") hide("escape");
  }

  return (
    <span
      className="admin-global-tooltip-trigger"
      onBlur={handleBlur}
      onClickCapture={() => hide("activate")}
      onFocus={(event: FocusEvent<HTMLSpanElement>) => show(event.target)}
      onKeyDown={handleKeyDown}
      onMouseEnter={(event: MouseEvent<HTMLSpanElement>) => show(event.target)}
      onMouseLeave={() => hide("hover-leave")}
      ref={triggerRef}
    >
      {children}
      {open && !disabled && typeof document !== "undefined"
        ? createPortal(
            <div
              className="admin-global-tooltip"
              data-ready={position ? "true" : "false"}
              dir="auto"
              ref={tooltipRef}
              role="tooltip"
              style={{ left: position?.left ?? 0, top: position?.top ?? 0 }}
            >
              {content}
            </div>,
            document.body
          )
        : null}
    </span>
  );
}
