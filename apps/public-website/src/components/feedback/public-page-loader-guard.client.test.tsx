import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en"
}));

import {
  PublicPageLoaderGuard,
  deferPublicPageLoaderClick,
  registerInitialPublicPageLoaderCommit,
  registerPublicPageLoaderCancellationListeners,
  schedulePublicPageLoaderPhaseTransition,
  shouldResetScrollForNavigation,
  shouldShowLoaderForNavigation
} from "./public-page-loader-guard.client";
import {
  createPublicPageLoaderState,
  transitionPublicPageLoader
} from "./public-page-loader-state";

afterEach(() => {
  vi.useRealTimers();
});

describe("PublicPageLoaderGuard", () => {
  it("does not schedule feedback when a link handler cancels navigation", () => {
    let deferred: (() => void) | undefined;
    let defaultPrevented = false;
    const dispatch = vi.fn();
    const onNavigationCanceled = vi.fn();
    const onNavigationPrimed = vi.fn();
    const onNavigationAccepted = vi.fn();
    deferPublicPageLoaderClick({
      activation: {
        currentHref: "https://taskedin.test/en",
        href: "https://taskedin.test/en/about-us"
      },
      dispatch,
      isDefaultPrevented: () => defaultPrevented,
      onNavigationCanceled,
      onNavigationPrimed,
      onNavigationAccepted,
      scheduleMicrotask: (callback) => {
        deferred = callback;
      }
    });

    defaultPrevented = true;
    expect(onNavigationPrimed).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "schedule" });
    deferred?.();

    expect(dispatch).toHaveBeenLastCalledWith({ type: "cancel" });
    expect(onNavigationCanceled).toHaveBeenCalledOnce();
    expect(onNavigationAccepted).not.toHaveBeenCalled();
  });

  it("primes feedback synchronously before an uncanceled link handler finishes", () => {
    let deferred: (() => void) | undefined;
    const dispatch = vi.fn();
    const onNavigationPrimed = vi.fn();
    const onNavigationAccepted = vi.fn();
    deferPublicPageLoaderClick({
      activation: {
        currentHref: "https://taskedin.test/en",
        href: "https://taskedin.test/en/about-us"
      },
      dispatch,
      isDefaultPrevented: () => false,
      onNavigationPrimed,
      onNavigationAccepted,
      scheduleMicrotask: (callback) => {
        deferred = callback;
      }
    });

    expect(onNavigationPrimed).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "schedule" });
    expect(onNavigationAccepted).not.toHaveBeenCalled();
    deferred?.();
    expect(onNavigationAccepted).toHaveBeenCalledOnce();
  });

  it("server-renders one visible initial loader tree with a no-JavaScript escape hatch", () => {
    const markup = renderToStaticMarkup(<PublicPageLoaderGuard enabled />);
    const loaderRoot = markup.match(/<div[^>]*data-public-page-loader="true"[^>]*>/)?.[0];

    expect(markup).toContain('data-loader-phase="loading"');
    expect(markup).toContain('aria-busy="true"');
    expect(loaderRoot).toBeDefined();
    expect(loaderRoot).toContain('data-loader-initial="true"');
    expect(loaderRoot).not.toContain('aria-hidden="true"');
    expect(markup.match(/data-loader-stair="true"/g)).toHaveLength(10);
    expect(markup).toContain("<noscript>");
    expect(markup).toContain("display:none!important");
  });

  it("commits the initial loader immediately when the document already finished loading", () => {
    const dispatch = vi.fn();
    const target = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    };

    const cleanup = registerInitialPublicPageLoaderCommit({
      dispatch,
      readyState: "complete",
      target
    });

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "commit" });
    expect(target.addEventListener).not.toHaveBeenCalled();
    cleanup();
  });

  it("commits the initial Device Hero without waiting for unrelated assets", () => {
    const dispatch = vi.fn();
    const target = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const cleanup = registerInitialPublicPageLoaderCommit({
      dispatch,
      heroReady: true,
      readyState: "interactive",
      target
    });
    expect(dispatch).toHaveBeenCalledWith({ type: "commit" });
    expect(target.addEventListener).not.toHaveBeenCalled();
    cleanup();
  });

  it("keeps other initial pages on the load event and removes the listener on cleanup", () => {
    const listeners = new Map<string, EventListener>();
    const dispatch = vi.fn();
    const target = {
      addEventListener: (type: string, listener: EventListener) => listeners.set(type, listener),
      removeEventListener: (type: string, listener: EventListener) => {
        if (listeners.get(type) === listener) listeners.delete(type);
      }
    };

    const cleanup = registerInitialPublicPageLoaderCommit({
      dispatch,
      readyState: "loading",
      target
    });

    expect(dispatch).not.toHaveBeenCalled();
    listeners.get("load")?.(new Event("load"));
    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "commit" });
    cleanup();
    expect(listeners.size).toBe(0);
  });

  it("renders nothing when Site Settings disable the loader", () => {
    expect(renderToStaticMarkup(<PublicPageLoaderGuard enabled={false} />)).toBe("");
  });

  it("keeps an active navigation visible until its maximum safety deadline", () => {
    vi.useFakeTimers();
    let state = transitionPublicPageLoader(createPublicPageLoaderState(true), {
      type: "schedule"
    });
    const dispatch = (event: Parameters<typeof transitionPublicPageLoader>[1]) => {
      state = transitionPublicPageLoader(state, event);
    };
    const cleanup = schedulePublicPageLoaderPhaseTransition(state.phase, dispatch);

    vi.advanceTimersByTime(14_999);
    expect(state).toEqual({ phase: "loading" });
    vi.advanceTimersByTime(1);
    cleanup();

    expect(state).toEqual({ phase: "hidden" });
  });

  it("finishes the stairs exit by the 820ms safety deadline", () => {
    vi.useFakeTimers();
    let state = transitionPublicPageLoader({ phase: "loading" }, { type: "commit" });
    const dispatch = (event: Parameters<typeof transitionPublicPageLoader>[1]) => {
      state = transitionPublicPageLoader(state, event);
    };

    schedulePublicPageLoaderPhaseTransition(state.phase, dispatch);
    vi.advanceTimersByTime(819);
    expect(state).toEqual({ phase: "exiting" });
    vi.advanceTimersByTime(1);
    expect(state).toEqual({ phase: "hidden" });
  });

  it("cancels active feedback on pagehide and removes its listeners on cleanup", () => {
    const listeners = new Map<string, EventListener>();
    const windowTarget = {
      addEventListener: (type: string, listener: EventListener) => listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type)
    };
    const dispatch = vi.fn();
    const cleanup = registerPublicPageLoaderCancellationListeners(windowTarget, dispatch);

    listeners.get("pagehide")?.(new Event("pagehide"));
    expect(dispatch).toHaveBeenCalledWith({ type: "cancel" });

    cleanup();
    expect(listeners.size).toBe(0);
  });
});

describe("shouldShowLoaderForNavigation", () => {
  const currentHref = "https://taskedin.test/en";

  it("starts feedback for an unmodified same-origin page navigation", () => {
    expect(
      shouldShowLoaderForNavigation({
        currentHref,
        href: "https://taskedin.test/en/about-us"
      })
    ).toBe(true);
  });

  it.each([
    { altKey: true, href: "https://taskedin.test/en/about-us" },
    { button: 1, href: "https://taskedin.test/en/about-us" },
    { href: "https://taskedin.test/en#overview" },
    { href: "https://taskedin.test/en?view=compact" },
    { href: "https://taskedin.test/en" },
    { ctrlKey: true, href: "https://taskedin.test/en/about-us" },
    { metaKey: true, href: "https://taskedin.test/en/about-us" },
    { shiftKey: true, href: "https://taskedin.test/en/about-us" },
    { href: "https://example.com", target: "_self" },
    { href: "mailto:hello@taskedin.net" },
    { href: "https://taskedin.test/en/about-us", target: "_blank" },
    { download: true, href: "https://taskedin.test/company-profile.pdf" },
    { href: "http://[invalid" }
  ])("does not obscure a navigation that keeps the document available", (activation) => {
    expect(shouldShowLoaderForNavigation({ currentHref, ...activation })).toBe(false);
  });
});

describe("shouldResetScrollForNavigation", () => {
  const currentHref = "https://taskedin.test/en";

  it("resets an accepted same-origin link to a different page", () => {
    expect(
      shouldResetScrollForNavigation({
        currentHref,
        href: "https://taskedin.test/en/about-us"
      })
    ).toBe(true);
  });

  it.each([
    { href: "https://taskedin.test/en#overview" },
    { href: "https://taskedin.test/en?view=compact" },
    { href: "https://example.com" },
    { href: "https://taskedin.test/en/about-us", target: "_blank" },
    { ctrlKey: true, href: "https://taskedin.test/en/about-us" }
  ])("preserves scroll for anchors, same-page state, and non-current-tab links", (activation) => {
    expect(shouldResetScrollForNavigation({ currentHref, ...activation })).toBe(false);
  });
});
