import { afterEach, describe, expect, it, vi } from "vitest";

import { isLoopIntersectionVisible, observeNearbyLoop } from "./use-loop-visibility.client";

describe("loop visibility boundary", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shares a near-viewport observer and stops sending updates to removed sections", () => {
    const callbacks: IntersectionObserverCallback[] = [];
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    let source: IntersectionObserver;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
          expect(options.rootMargin).toBe("100px 0px");
          callbacks.push(callback);
          source = this as unknown as IntersectionObserver;
        }
        observe = observe;
        unobserve = unobserve;
        disconnect = disconnect;
      }
    );
    const hero = {} as Element;
    const footer = {} as Element;
    const updateHero = vi.fn();
    const updateFooter = vi.fn();
    const stopHero = observeNearbyLoop(hero, updateHero);
    const stopFooter = observeNearbyLoop(footer, updateFooter);
    expect(callbacks).toHaveLength(1);
    expect(observe).toHaveBeenCalledTimes(2);
    const send = (target: Element, isIntersecting: boolean) =>
      callbacks[0]!([{ target, isIntersecting } as IntersectionObserverEntry], source);
    send(hero, true);
    expect(updateHero).toHaveBeenCalledWith(true);
    expect(updateFooter).not.toHaveBeenCalled();
    const extra = vi.fn();
    const stopExtra = observeNearbyLoop(hero, extra);
    expect(extra).toHaveBeenCalledWith(true);
    stopExtra();
    expect(unobserve).not.toHaveBeenCalled();
    stopHero();
    expect(unobserve).toHaveBeenCalledWith(hero);
    send(hero, false);
    expect(updateHero).toHaveBeenCalledTimes(1);
    send(footer, true);
    expect(updateFooter).toHaveBeenCalledWith(true);
    stopFooter();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("runs loops only while the observed section intersects the viewport", () => {
    expect(isLoopIntersectionVisible({ intersectionRatio: 0.25, isIntersecting: true })).toBe(true);
    expect(isLoopIntersectionVisible({ intersectionRatio: 0, isIntersecting: false })).toBe(false);
  });

  it("does not infer visibility from a stale positive ratio", () => {
    expect(isLoopIntersectionVisible({ intersectionRatio: 0.25, isIntersecting: false })).toBe(
      false
    );
  });
});
