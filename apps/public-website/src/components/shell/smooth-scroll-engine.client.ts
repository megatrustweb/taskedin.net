import { onPageScrollLockChange, pageScrollLocked } from "./overlay-lock";
import { PageScrollAnimator, type PageScrollAnimationOutcome } from "./page-scroll-animator";
import { PageScrollWheelListener } from "./page-scroll-wheel-listener";
import {
  nestedScrollerConsumesDelta,
  normalizePageScrollProfile,
  normalizeWheelDelta,
  resolvePageScrollMode,
  resolveSamePageHash,
  WheelInputClassifier,
  type PageScrollMode,
  type PageScrollPace,
  type PageScrollProfile
} from "./smooth-scroll-policy";

const pageScrollRequestEvent = "taskedin:page-scroll-request";
const nativeWheelTargetSelector =
  "input, textarea, select, option, iframe, video, [contenteditable='true'], [data-page-scroll-native]";
const scrollKeys = new Set(["ArrowDown", "ArrowUp", "End", "Home", "PageDown", "PageUp", " "]);

type PageScrollRequestDetail = {
  onFinished?: (outcome: PageScrollAnimationOutcome) => void;
  pace?: Exclude<PageScrollPace, "wheel">;
  top: number;
};

type EnabledPageScrollProfile = Exclude<PageScrollProfile, "off">;

function maximumPageScrollY() {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

function motionProfile(): PageScrollProfile {
  const themeSource =
    document.querySelector<HTMLElement>(".site-shell") ?? document.documentElement;
  return normalizePageScrollProfile(
    getComputedStyle(themeSource).getPropertyValue("--motion-profile").trim()
  );
}

function eventTargetElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target;
  return target instanceof Node ? target.parentElement : null;
}

function elementConsumesWheel(target: EventTarget | null, deltaY: number): boolean {
  const element = eventTargetElement(target);
  if (!element) return false;
  if (element.closest(nativeWheelTargetSelector)) return true;

  let candidate: Element | null = element;
  while (candidate && candidate !== document.body && candidate !== document.documentElement) {
    if (candidate instanceof HTMLElement) {
      const overflowY = getComputedStyle(candidate).overflowY;
      if (
        (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
        nestedScrollerConsumesDelta({
          clientHeight: candidate.clientHeight,
          deltaY,
          scrollHeight: candidate.scrollHeight,
          scrollTop: candidate.scrollTop
        })
      ) {
        return true;
      }
    }
    candidate = candidate.parentElement;
  }
  return false;
}

function targetForHash(hash: string): HTMLElement | null {
  let name: string;
  try {
    name = decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
  const byId = document.getElementById(name);
  if (byId) return byId;
  return (
    Array.from(document.getElementsByName(name)).find(
      (candidate): candidate is HTMLElement => candidate instanceof HTMLElement
    ) ?? null
  );
}

function targetScrollY(target: HTMLElement) {
  const scrollMargin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  return target.getBoundingClientRect().top + window.scrollY - scrollMargin;
}

function focusHashTarget(target: HTMLElement) {
  const naturallyFocusable = target.matches(
    "a[href], button, input, select, textarea, summary, [tabindex]"
  );
  const temporaryTabIndex = !naturallyFocusable && !target.hasAttribute("tabindex");
  if (temporaryTabIndex) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  if (temporaryTabIndex) {
    target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
  }
}

export function mountSmoothScrollEngine() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  let mode: PageScrollMode = "native";
  let profile: EnabledPageScrollProfile = "standard";
  const wheelInputClassifier = new WheelInputClassifier();

  const animator = new PageScrollAnimator({
    cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
    maxY: maximumPageScrollY,
    now: () => window.performance.now(),
    readY: () => Math.max(0, window.scrollY),
    requestFrame: (callback) => window.requestAnimationFrame(callback),
    writeY: (nextY) => window.scrollTo({ behavior: "auto", left: window.scrollX, top: nextY })
  });

  const onWheel = (event: WheelEvent) => {
    if (mode !== "enhanced" || pageScrollLocked()) return;
    const inputKind = wheelInputClassifier.classify({
      ctrlKey: event.ctrlKey,
      deltaMode: event.deltaMode,
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      timeStamp: event.timeStamp,
      wheelDeltaY: (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
    });
    if (
      event.defaultPrevented ||
      inputKind === "native" ||
      elementConsumesWheel(event.target, event.deltaY)
    ) {
      animator.cancel();
      return;
    }

    const deltaY = normalizeWheelDelta({
      deltaMode: event.deltaMode,
      deltaY: event.deltaY,
      viewportHeight: window.innerHeight
    });
    if (deltaY === 0) return;
    event.preventDefault();
    animator.scrollBy(deltaY, profile);
  };

  const wheelListener = new PageScrollWheelListener(window, onWheel);
  const syncMode = () => {
    const nextProfile = motionProfile();
    mode = resolvePageScrollMode({
      documentVisible: document.visibilityState === "visible",
      finePointer: finePointer.matches,
      prefersReducedMotion: reducedMotion.matches,
      profile: nextProfile
    });
    profile = nextProfile === "off" ? "standard" : nextProfile;
    wheelListener.setEnabled(mode === "enhanced");
    if (mode === "enhanced") {
      document.documentElement.dataset.smoothScroll = "enhanced";
    } else {
      document.documentElement.dataset.smoothScroll = nextProfile === "off" ? "off" : "native";
      wheelInputClassifier.reset();
      animator.cancel();
    }
  };

  const onPageScrollRequest = (event: Event) => {
    if (mode !== "enhanced" || !(event instanceof CustomEvent)) return;
    const detail = event.detail as Partial<PageScrollRequestDetail> | null;
    if (!detail || typeof detail.top !== "number" || !Number.isFinite(detail.top)) return;
    if (detail.onFinished !== undefined && typeof detail.onFinished !== "function") return;
    if (
      detail.pace !== undefined &&
      detail.pace !== "default" &&
      detail.pace !== "magnetic" &&
      detail.pace !== "quick"
    ) {
      return;
    }
    event.preventDefault();
    if (pageScrollLocked()) {
      detail.onFinished?.("cancelled");
      return;
    }
    animator.scrollTo(detail.top, profile, detail.onFinished, detail.pace);
  };

  const onDocumentClick = (event: MouseEvent) => {
    if (
      mode !== "enhanced" ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const anchor = eventTargetElement(event.target)?.closest<HTMLAnchorElement>("a[href]");
    if (!anchor || anchor.download || (anchor.target && anchor.target !== "_self")) return;
    const hash = resolveSamePageHash(anchor.href, window.location.href);
    if (!hash) return;
    const target = targetForHash(hash);
    if (!target) return;

    event.preventDefault();
    if (window.location.hash !== hash) window.history.pushState(window.history.state, "", hash);
    focusHashTarget(target);
    animator.scrollTo(targetScrollY(target), profile);
  };

  const cancelForKeyboard = (event: KeyboardEvent) => {
    if (scrollKeys.has(event.key)) animator.cancel();
  };
  const cancel = () => animator.cancel();
  const themeSource = document.querySelector<HTMLElement>(".site-shell");
  const observer = themeSource ? new MutationObserver(syncMode) : null;
  // overflow:hidden blocks native input but not an existing scrollTo animation.
  const unsubscribe = onPageScrollLockChange((locked) => {
    if (locked && animator.active) animator.cancel();
  });

  syncMode();
  window.addEventListener(pageScrollRequestEvent, onPageScrollRequest);
  window.addEventListener("keydown", cancelForKeyboard);
  window.addEventListener("pointerdown", cancel, { passive: true });
  window.addEventListener("touchstart", cancel, { passive: true });
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("visibilitychange", syncMode);
  reducedMotion.addEventListener("change", syncMode);
  finePointer.addEventListener("change", syncMode);
  observer?.observe(themeSource!, { attributeFilter: ["style"], attributes: true });

  return () => {
    unsubscribe();
    animator.cancel();
    observer?.disconnect();
    delete document.documentElement.dataset.smoothScroll;
    wheelListener.dispose();
    window.removeEventListener(pageScrollRequestEvent, onPageScrollRequest);
    window.removeEventListener("keydown", cancelForKeyboard);
    window.removeEventListener("pointerdown", cancel);
    window.removeEventListener("touchstart", cancel);
    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("visibilitychange", syncMode);
    reducedMotion.removeEventListener("change", syncMode);
    finePointer.removeEventListener("change", syncMode);
  };
}
