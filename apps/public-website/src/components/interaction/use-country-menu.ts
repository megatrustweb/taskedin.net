import { useEffect, useLayoutEffect, useRef } from "react";

export function useCountryMenu(open: boolean, activeCode?: string) {
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const field = input.current;
    const menu = panel.current;
    if (!open || !field || !menu) return;
    const dialog = field.closest("dialog");
    const heading = dialog
      ? dialog.querySelector("[data-quote-heading]")
      : document.querySelector(".shell-header");
    const scroller = dialog ?? window;
    const viewport = window.visualViewport;
    // Measure the scrollable dialog as well as the keyboard-reduced mobile viewport.
    const position = () => {
      const rect = field.getBoundingClientRect();
      const bounds = dialog?.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const above =
        rect.top - Math.max(top, heading?.getBoundingClientRect().bottom ?? bounds?.top ?? top);
      const below = Math.min(bottom, bounds?.bottom ?? bottom) - rect.bottom;
      const flip = below < 240 && above > below;
      menu.dataset.side = flip ? "above" : "below";
      menu.style.maxBlockSize = Math.min(240, Math.max(72, (flip ? above : below) - 14)) + "px";
    };
    position();
    scroller.addEventListener("scroll", position);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      scroller.removeEventListener("scroll", position);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [open]);

  useEffect(() => {
    if (activeCode)
      panel.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [activeCode]);

  return { input, panel };
}
