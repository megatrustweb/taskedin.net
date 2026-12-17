"use client";

import { useEffect, useLayoutEffect, useId, useRef, useState } from "react";

import type { SupportedLanguage } from "../../lib/types";

const NATIVE_SMOOTH_SCROLL_SETTLE_MS = 800;

export function shouldShowScrollToTop(scrollY: number, viewportHeight: number): boolean {
  return scrollY >= Math.max(320, viewportHeight * 0.45);
}

export function scrollBehaviorForPreference(reducedMotion: boolean): ScrollBehavior {
  return reducedMotion ? "auto" : "smooth";
}

// Observe just the fixed button's footprint. Reading layout on every scroll
// would compete with the section reveal animations.
function observeCoveredContent(button: HTMLButtonElement, onChange: (covered: boolean) => void) {
  const shell = button.closest(".site-shell");
  if (!shell || typeof IntersectionObserver === "undefined") return;

  let observer: IntersectionObserver | undefined;
  const observe = () => {
    observer?.disconnect();
    const { clientHeight, clientWidth } = document.documentElement;
    const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight } = button;
    const margins = [
      -top,
      left + offsetWidth - clientWidth,
      top + offsetHeight - clientHeight,
      -left
    ];
    const covered = new Set<Element>();
    observer = new IntersectionObserver(
      (entries, source) => {
        if (observer !== source) return;
        for (const entry of entries) {
          if (entry.isIntersecting) covered.add(entry.target);
          else covered.delete(entry.target);
        }
        onChange(covered.size > 0);
      },
      { rootMargin: margins.map((value) => `${value + 5}px`).join(" ") }
    );
    // Treat the whole compact stack as one area so the button does not flicker
    // between cards or cover the next title as it enters the viewport.
    const targets = shell.querySelectorAll(
      ":is(.site-main, .shell-footer) :is(a[href], button, input, select, textarea, summary, [role=button]), " +
        ".site-main :is([data-feature-wheel-compact-stack], .home-pricing__grid, .home-tabs, .cms-section-heading, " +
        ".home-mobile-showcase, .home-app-layout--mobile-showcase .home-app-layout__media)"
    );
    for (const target of targets) observer.observe(target);
    if (!targets.length) onChange(false);
  };

  observe();
  window.addEventListener("resize", observe);
  return () => {
    observer?.disconnect();
    observer = undefined;
    window.removeEventListener("resize", observe);
  };
}

export function ScrollToTopButton({ language }: Readonly<{ language: SupportedLanguage }>) {
  const [pastThreshold, setPastThreshold] = useState(false);
  const [covered, setCovered] = useState(false);
  const visible = pastThreshold && !covered;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const scrollingToTop = useRef(false);
  const settleTimer = useRef<number | undefined>(undefined);
  const tooltipId = useId();
  const label = language === "ar" ? "العودة إلى الأعلى" : "Back to top";

  useEffect(() => {
    if (buttonRef.current && pastThreshold) {
      return observeCoveredContent(buttonRef.current, setCovered);
    }
  }, [language, pastThreshold]);

  // Sample restored positions before passive motion effects touch section styles.
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (scrollingToTop.current) return;
      setPastThreshold(shouldShowScrollToTop(window.scrollY, window.innerHeight));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    if (window.scrollY) update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      if (settleTimer.current !== undefined) window.clearTimeout(settleTimer.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const scrollToTop = () => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = scrollBehaviorForPreference(reducedMotion);
    scrollingToTop.current = true;
    window.scrollTo({ behavior, top: 0 });
    setPastThreshold(false);
    if (settleTimer.current !== undefined) window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(
      () => {
        scrollingToTop.current = false;
        settleTimer.current = undefined;
        setPastThreshold(shouldShowScrollToTop(window.scrollY, window.innerHeight));
      },
      behavior === "smooth" ? NATIVE_SMOOTH_SCROLL_SETTLE_MS : 0
    );
  };

  return (
    <button
      aria-describedby={tooltipId}
      aria-label={label}
      className="shell-scroll-top"
      data-development={process.env.NODE_ENV === "development" ? "true" : undefined}
      data-visible={visible ? "true" : "false"}
      onClick={scrollToTop}
      ref={buttonRef}
      tabIndex={visible ? 0 : -1}
      type="button"
    >
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <path d="m6.5 14.5 5.5-5.5 5.5 5.5" />
      </svg>
      <span className="shell-scroll-top__tooltip" id={tooltipId} role="tooltip">
        {label}
      </span>
    </button>
  );
}
