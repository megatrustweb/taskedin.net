"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import { PublicPageLoader } from "./public-page-loader";
import { usePublicPageLoaderEnabled } from "./public-page-loader-preference";
import { PUBLIC_PAGE_LOADER_EXIT_FALLBACK_MS } from "./public-page-loader-motion";
import {
  createPublicPageLoaderState,
  type PublicPageLoaderEvent,
  type PublicPageLoaderLifecyclePhase,
  transitionPublicPageLoader
} from "./public-page-loader-state";

const MAXIMUM_FEEDBACK_DURATION_MS = 15_000;
const NO_SCRIPT_LOADER_STYLE = "[data-public-page-loader]{display:none!important}";

type NavigationActivation = Readonly<{
  altKey?: boolean;
  button?: number;
  ctrlKey?: boolean;
  currentHref: string;
  download?: boolean;
  href: string;
  metaKey?: boolean;
  shiftKey?: boolean;
  target?: string;
}>;

type PublicPageLoaderDispatch = (event: PublicPageLoaderEvent) => void;
type PublicPageLoaderLoadTarget = Readonly<{
  addEventListener: (type: "load", listener: EventListener) => void;
  removeEventListener: (type: "load", listener: EventListener) => void;
}>;
type PublicPageLoaderTimerHandle = number | ReturnType<typeof globalThis.setTimeout>;
type PublicPageLoaderTimerHost = Readonly<{
  clearTimeout: (handle: PublicPageLoaderTimerHandle) => void;
  setTimeout: (callback: () => void, delay: number) => PublicPageLoaderTimerHandle;
}>;
type PublicPageLoaderCancellationTarget = Readonly<{
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}>;

const DEFAULT_TIMER_HOST: PublicPageLoaderTimerHost = {
  clearTimeout: (handle) =>
    globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>),
  setTimeout: (callback, delay) => globalThis.setTimeout(callback, delay)
};

export function registerInitialPublicPageLoaderCommit({
  dispatch,
  heroReady = false,
  readyState,
  target
}: Readonly<{
  dispatch: PublicPageLoaderDispatch;
  heroReady?: boolean;
  readyState: DocumentReadyState;
  target: PublicPageLoaderLoadTarget;
}>): () => void {
  const commit: EventListener = () => dispatch({ type: "commit" });

  if (heroReady || readyState === "complete") {
    dispatch({ type: "commit" });
    return () => undefined;
  }

  target.addEventListener("load", commit);
  return () => target.removeEventListener("load", commit);
}

export function schedulePublicPageLoaderPhaseTransition(
  phase: PublicPageLoaderLifecyclePhase,
  dispatch: PublicPageLoaderDispatch,
  timerHost: PublicPageLoaderTimerHost = DEFAULT_TIMER_HOST
): () => void {
  const transition =
    phase === "loading"
      ? { delay: MAXIMUM_FEEDBACK_DURATION_MS, event: { type: "cancel" } as const }
      : phase === "exiting"
        ? { delay: PUBLIC_PAGE_LOADER_EXIT_FALLBACK_MS, event: { type: "finish" } as const }
        : null;
  if (!transition) return () => undefined;

  const timeout = timerHost.setTimeout(() => dispatch(transition.event), transition.delay);
  return () => timerHost.clearTimeout(timeout);
}

export function registerPublicPageLoaderCancellationListeners(
  target: PublicPageLoaderCancellationTarget,
  dispatch: PublicPageLoaderDispatch
): () => void {
  const cancel: EventListener = () => dispatch({ type: "cancel" });
  const eventTypes = ["error", "pagehide", "unhandledrejection"];
  for (const eventType of eventTypes) target.addEventListener(eventType, cancel);

  return () => {
    for (const eventType of eventTypes) target.removeEventListener(eventType, cancel);
  };
}

export function shouldShowLoaderForNavigation({
  altKey = false,
  button = 0,
  ctrlKey = false,
  currentHref,
  download = false,
  href,
  metaKey = false,
  shiftKey = false,
  target = ""
}: NavigationActivation): boolean {
  if (button !== 0 || altKey || ctrlKey || metaKey || shiftKey || download) return false;

  const normalizedTarget = target.trim().toLowerCase();
  if (normalizedTarget !== "" && normalizedTarget !== "_self") return false;

  try {
    const current = new URL(currentHref);
    const destination = new URL(href, current);

    return destination.origin === current.origin && destination.pathname !== current.pathname;
  } catch {
    return false;
  }
}

export function shouldResetScrollForNavigation(activation: NavigationActivation): boolean {
  return shouldShowLoaderForNavigation(activation);
}

export function deferPublicPageLoaderClick({
  activation,
  dispatch,
  isDefaultPrevented,
  onNavigationCanceled,
  onNavigationPrimed,
  onNavigationAccepted,
  scheduleMicrotask = (callback) => globalThis.queueMicrotask(callback)
}: Readonly<{
  activation: NavigationActivation;
  dispatch: PublicPageLoaderDispatch;
  isDefaultPrevented: () => boolean;
  onNavigationCanceled?: () => void;
  onNavigationPrimed?: () => void;
  onNavigationAccepted?: () => void;
  scheduleMicrotask?: (callback: () => void) => void;
}>) {
  if (!shouldShowLoaderForNavigation(activation)) return;

  onNavigationPrimed?.();
  dispatch({ type: "schedule" });
  scheduleMicrotask(() => {
    if (isDefaultPrevented()) {
      onNavigationCanceled?.();
      dispatch({ type: "cancel" });
      return;
    }
    onNavigationAccepted?.();
  });
}

function synchronizeLoaderElementPhase(
  element: HTMLDivElement | null,
  phase: PublicPageLoaderLifecyclePhase
) {
  if (!element) return;
  element.dataset.loaderPhase = phase;
  element.setAttribute("aria-busy", String(phase === "loading"));
  if (phase === "loading") element.removeAttribute("aria-hidden");
  else element.setAttribute("aria-hidden", "true");
}

function resetScrollBeforeLoaderExit(onReady: () => void) {
  const rootStyle = document.documentElement.style;
  const bodyStyle = document.body.style;
  const previousRootBehavior = rootStyle.scrollBehavior;
  const previousBodyBehavior = bodyStyle.scrollBehavior;
  let active = true;
  let frame = 0;
  const restore = () => {
    rootStyle.scrollBehavior = previousRootBehavior;
    bodyStyle.scrollBehavior = previousBodyBehavior;
  };
  const moveToTop = () => window.scrollTo({ behavior: "auto", left: 0, top: 0 });

  rootStyle.scrollBehavior = "auto";
  bodyStyle.scrollBehavior = "auto";
  moveToTop();
  frame = window.requestAnimationFrame(() => {
    if (!active) return;
    moveToTop();
    restore();
    active = false;
    onReady();
  });

  return () => {
    if (!active) return;
    active = false;
    window.cancelAnimationFrame(frame);
    restore();
  };
}

export function PublicPageLoaderGuard({
  enabled: enabledOverride
}: Readonly<{ enabled?: boolean }> = {}) {
  const contextualEnabled = usePublicPageLoaderEnabled();
  const enabled = enabledOverride ?? contextualEnabled;
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const loaderElement = useRef<HTMLDivElement>(null);
  const resetScrollOnCommit = useRef(false);
  const scrollResetCleanup = useRef<(() => void) | null>(null);
  const [state, dispatch] = useReducer(
    transitionPublicPageLoader,
    enabled,
    createPublicPageLoaderState
  );

  useEffect(() => {
    if (!enabled) {
      dispatch({ type: "disable" });
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !state.initial) return undefined;

    return registerInitialPublicPageLoaderCommit({
      dispatch,
      heroReady: !!document.querySelector(
        ".site-shell > .site-main > :is(.home-section--hero--homeHeroV2, .pricing-page-section--inner_hero--pricingHero):first-of-type"
      ),
      readyState: document.readyState,
      target: window
    });
  }, [enabled, state.initial]);

  useLayoutEffect(() => {
    if (previousPathname.current === pathname) return;

    previousPathname.current = pathname;
    scrollResetCleanup.current?.();
    scrollResetCleanup.current = null;
    if (resetScrollOnCommit.current) {
      resetScrollOnCommit.current = false;
      scrollResetCleanup.current = resetScrollBeforeLoaderExit(() => {
        scrollResetCleanup.current = null;
        dispatch({ type: "commit" });
      });
      return;
    }
    dispatch({ type: "commit" });
  }, [pathname]);

  useEffect(
    () => () => {
      scrollResetCleanup.current?.();
    },
    []
  );

  useEffect(() => {
    const startForAnchor = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;

      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;

      deferPublicPageLoaderClick({
        activation: {
          altKey: event.altKey,
          button: event.button,
          ctrlKey: event.ctrlKey,
          currentHref: window.location.href,
          download: anchor.hasAttribute("download"),
          href: anchor.href,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          target: anchor.target
        },
        dispatch: enabled ? dispatch : () => undefined,
        isDefaultPrevented: () => event.defaultPrevented,
        onNavigationCanceled: () => {
          resetScrollOnCommit.current = false;
          synchronizeLoaderElementPhase(loaderElement.current, "hidden");
        },
        onNavigationPrimed: () => {
          resetScrollOnCommit.current = true;
          synchronizeLoaderElementPhase(loaderElement.current, "loading");
        }
      });
    };
    const startForHistoryNavigation = () => {
      resetScrollOnCommit.current = false;
    };
    const removeCancellationListeners = registerPublicPageLoaderCancellationListeners(
      window,
      dispatch
    );

    document.addEventListener("click", startForAnchor, true);
    window.addEventListener("popstate", startForHistoryNavigation);

    return () => {
      document.removeEventListener("click", startForAnchor, true);
      window.removeEventListener("popstate", startForHistoryNavigation);
      removeCancellationListeners();
    };
  }, [enabled]);

  useEffect(() => {
    return schedulePublicPageLoaderPhaseTransition(state.phase, dispatch, {
      clearTimeout: (handle) => window.clearTimeout(handle as number),
      setTimeout: (callback, delay) => window.setTimeout(callback, delay)
    });
  }, [state.phase]);

  if (!enabled) return null;

  return (
    <>
      <PublicPageLoader
        initial={state.initial}
        onExitAnimationEnd={({ animationName, pseudoElement }) =>
          dispatch({ animationName, pseudoElement, type: "animation-end" })
        }
        phase={state.phase}
        rootRef={loaderElement}
      />
      <noscript>
        <style>{NO_SCRIPT_LOADER_STYLE}</style>
      </noscript>
    </>
  );
}
