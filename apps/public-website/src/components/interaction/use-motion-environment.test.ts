import { afterEach, describe, expect, it, vi } from "vitest";

import {
  motionProfileFromElements,
  readBrowserMotionEnvironment
} from "./use-motion-environment.client";

describe("motion environment profile lookup", () => {
  afterEach(() => vi.unstubAllGlobals());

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
