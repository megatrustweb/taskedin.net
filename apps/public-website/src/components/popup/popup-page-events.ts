import { scrollProgress } from "./popup-schedule";

const activeControls = [
  "dialog[open]",
  '[role="dialog"][aria-modal="true"]:not(.promotional-popup__dialog):not([hidden]):not([aria-hidden="true"])',
  '.shell-header [aria-expanded="true"]',
  ".contact-form:focus-within",
  '.contact-form[aria-busy="true"]',
  '.promotional-popup__lead-form button[type="submit"]:disabled'
].join(",");

export function popupBlocked() {
  if (document.hidden || document.querySelector(activeControls)) return true;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active.closest(".promotional-popup")) return false;
  return (
    active.isContentEditable ||
    active.matches('input:not([type="button"]), textarea, select, [role="textbox"]')
  );
}

// Observe only while a due dialog is blocked, never while simply browsing.
// Wait one frame on focus changes so field-to-field movement stays uninterrupted.
export function whenPopupClear(show: () => void) {
  if (!popupBlocked()) {
    show();
    return () => {};
  }
  let frame = 0;
  const resume = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      if (popupBlocked()) return;
      cancel();
      show();
    });
  };
  const observer = new MutationObserver(resume);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributeFilter: ["aria-expanded", "aria-hidden", "aria-busy", "hidden", "open", "disabled"]
  });
  document.addEventListener("focusout", resume);
  document.addEventListener("visibilitychange", resume);
  function cancel() {
    observer.disconnect();
    document.removeEventListener("focusout", resume);
    document.removeEventListener("visibilitychange", resume);
    if (frame) window.cancelAnimationFrame(frame);
  }
  return cancel;
}

interface PageSchedule {
  advance: (type: "DELAY" | "SCROLL", progress: number) => number | undefined;
  hasScroll: boolean;
  dispose: () => void;
}

export function popupTimerOrigin(hydrating: boolean) {
  if (hydrating) {
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (navigation?.loadEventEnd) return navigation.loadEventEnd;
  }
  return performance.now();
}

export function installPopupSchedule(schedule: PageSchedule, hydrating: boolean) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  const monitorScroll = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      const root = document.scrollingElement ?? document.documentElement;
      const progress = scrollProgress(root.scrollTop, root.scrollHeight, root.clientHeight);
      if (schedule.advance("SCROLL", progress) === undefined) stopScroll();
    });
  };
  const stopScroll = () => {
    if (frame) window.cancelAnimationFrame(frame);
    window.removeEventListener("scroll", monitorScroll);
    window.removeEventListener("resize", monitorScroll);
  };
  const start = () => {
    const origin = popupTimerOrigin(hydrating);
    const tick = () => {
      const next = schedule.advance("DELAY", performance.now() - origin);
      if (next !== undefined)
        timer = setTimeout(tick, Math.max(1, Math.ceil(next + origin - performance.now())));
    };
    tick();
    if (schedule.hasScroll) {
      window.addEventListener("scroll", monitorScroll, { passive: true });
      window.addEventListener("resize", monitorScroll);
      monitorScroll();
    }
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });

  return () => {
    schedule.dispose();
    if (timer !== undefined) clearTimeout(timer);
    stopScroll();
    window.removeEventListener("load", start);
  };
}
