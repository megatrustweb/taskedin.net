import { afterEach, describe, expect, it, vi } from "vitest";

import { acquireOverlayLock } from "../shell/overlay-lock";
import {
  motionEnvironmentStore,
  motionProfileFromElements,
  motionViewportHeight,
  readBrowserMotionEnvironment
} from "./use-motion-environment.client";

describe("motion environment profile lookup", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("pauses behind nested overlays and resumes only on an uncovered visible page", () => {
    const doc = Object.assign(new EventTarget(), {
      body: { style: { overflow: "" } },
      documentElement: { dataset: {} },
      querySelector: () => null,
      visibilityState: "visible"
    });
    const readWidth = vi.fn(() => 1280);
    vi.stubGlobal("document", doc);
    vi.stubGlobal(
      "window",
      Object.assign(new EventTarget(), {
        innerHeight: 800,
        matchMedia: () => Object.assign(new EventTarget(), { matches: false })
      })
    );
    const states: boolean[] = [];
    Object.defineProperty(window, "innerWidth", { get: readWidth });
    const unsubscribe = motionEnvironmentStore.subscribe(() => {
      states.push(motionEnvironmentStore.getSnapshot().documentVisible);
    });
    try {
      const campaign = acquireOverlayLock();
      const drawer = acquireOverlayLock();
      campaign.release();
      campaign.release();
      expect(states).toEqual([false]);
      expect(readWidth).toHaveBeenCalledTimes(1);
      doc.visibilityState = "hidden";
      doc.dispatchEvent(new Event("visibilitychange"));
      drawer.release();
      expect(states).toEqual([false]);
      doc.visibilityState = "visible";
      doc.dispatchEvent(new Event("visibilitychange"));
      acquireOverlayLock().release();
      expect(states).toEqual([false, true, false, true]);
    } finally {
      unsubscribe();
    }
    acquireOverlayLock().release();
    expect(motionEnvironmentStore.getSnapshot().ready).toBe(false);
  });

  it("shares the pre-layout height until resize without rerendering motion consumers", () => {
    let height = 840;
    const readHeight = vi.fn(() => height);
    const viewport = Object.assign(new EventTarget(), {
      innerWidth: 390,
      matchMedia: () => Object.assign(new EventTarget(), { matches: false })
    });
    Object.defineProperty(viewport, "innerHeight", { get: readHeight });
    vi.stubGlobal("window", viewport);
    vi.stubGlobal(
      "document",
      Object.assign(new EventTarget(), {
        documentElement: { dataset: {} },
        querySelector: () => null,
        visibilityState: "visible"
      })
    );

    const notify = vi.fn();
    const unsubscribe = motionEnvironmentStore.subscribe(notify);
    try {
      expect(motionViewportHeight()).toBe(840);
      expect(motionViewportHeight()).toBe(840);
      expect(readHeight).toHaveBeenCalledTimes(1);
      height = 330;
      viewport.dispatchEvent(new Event("resize"));
      expect(motionViewportHeight()).toBe(330);
      expect(readHeight).toHaveBeenCalledTimes(2);
      expect(notify).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }

    height = 600;
    viewport.dispatchEvent(new Event("resize"));
    expect(readHeight).toHaveBeenCalledTimes(2);
    expect(motionViewportHeight()).toBe(600);
  });

  it("reads the CMS shell profile without forcing computed style and falls back to the root", () => {
    expect(
      motionProfileFromElements(
        { dataset: { motionProfile: "expressive" } },
        { dataset: { motionProfile: "standard" } }
      )
    ).toBe("expressive");
    expect(motionProfileFromElements(null, { dataset: { motionProfile: "subtle" } })).toBe(
      "subtle"
    );
    expect(motionProfileFromElements(null, { dataset: {} })).toBe("");
  });

  it("builds the live snapshot from attributes and media queries without computed style", () => {
    const siteShell = { dataset: { motionProfile: "expressive" } };
    vi.stubGlobal("document", {
      documentElement: { dataset: { motionProfile: "standard" } },
      querySelector: () => siteShell,
      visibilityState: "visible"
    });
    vi.stubGlobal("window", {
      innerWidth: 412,
      matchMedia: (query: string) => ({ matches: query.includes("pointer: fine") })
    });

    expect(readBrowserMotionEnvironment()).toEqual({
      documentVisible: true,
      pointer: "fine",
      prefersReducedMotion: false,
      profile: "expressive",
      ready: true,
      width: 412
    });
  });
});
