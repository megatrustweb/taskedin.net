import { afterEach, describe, expect, it, vi } from "vitest";

import { acquireOverlayLock } from "./overlay-lock";
import { mountSmoothScrollEngine } from "./smooth-scroll-engine.client";

describe("smooth scrolling behind a popup or drawer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("stops programmatic animation when an overlay locks, then resumes after final release", () => {
    const requestAnimationFrame = vi.fn(() => 17);
    const cancelAnimationFrame = vi.fn();
    const browser = Object.assign(new EventTarget(), {
      matchMedia: (query: string) =>
        Object.assign(new EventTarget(), { matches: query.includes("hover") }),
      requestAnimationFrame,
      cancelAnimationFrame,
      innerHeight: 700,
      scrollY: 20
    });
    vi.stubGlobal("window", browser);
    vi.stubGlobal(
      "document",
      Object.assign(new EventTarget(), {
        visibilityState: "visible",
        querySelector: () => null,
        documentElement: { dataset: {}, scrollHeight: 4000 },
        body: { style: { overflow: "" } }
      })
    );
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "standard" }));
    const stop = mountSmoothScrollEngine();
    const onFinished = vi.fn();
    const request = () =>
      browser.dispatchEvent(
        new CustomEvent("taskedin:page-scroll-request", {
          cancelable: true,
          detail: { top: 2500, onFinished }
        })
      );

    request();
    const menu = acquireOverlayLock();
    const dialog = acquireOverlayLock();
    try {
      expect(cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(17);
      expect(onFinished).toHaveBeenCalledExactlyOnceWith("cancelled");
      menu.release();
      request();
      expect(requestAnimationFrame).toHaveBeenCalledOnce();
      expect(onFinished).toHaveBeenCalledTimes(2);
      dialog.release();
      request();
      expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
    } finally {
      dialog.release();
      menu.release();
      stop();
    }
  });
});
