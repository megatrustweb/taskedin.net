import { describe, expect, it } from "vitest";

import {
  createPublicPageLoaderState,
  type PublicPageLoaderEvent,
  transitionPublicPageLoader
} from "./public-page-loader-state";

describe("public page loader state", () => {
  it("starts with SSR loading feedback when enabled and stays absent when disabled", () => {
    expect(createPublicPageLoaderState(true)).toEqual({ phase: "loading", initial: true });
    expect(createPublicPageLoaderState(false)).toEqual({ phase: "hidden" });
  });

  it("keeps the initial marker through hydration and clears it on the first navigation", () => {
    const initial = createPublicPageLoaderState(true);
    const exiting = transitionPublicPageLoader(initial, { type: "commit" });
    expect(exiting).toEqual({ phase: "exiting", initial: true });
    expect(transitionPublicPageLoader(exiting, { type: "finish" })).toEqual({ phase: "hidden" });
    for (const state of [initial, exiting]) {
      expect(transitionPublicPageLoader(state, { type: "schedule" })).toEqual({ phase: "loading" });
    }
  });

  it("accepts a server-started exit but ignores a stale exit during a new navigation", () => {
    const initial = createPublicPageLoaderState(true);
    const end = {
      type: "animation-end",
      animationName: "public-loader-layer-exit",
      pseudoElement: ""
    } as const;
    expect(transitionPublicPageLoader(initial, end)).toEqual({ phase: "hidden" });
    const navigation = transitionPublicPageLoader(initial, { type: "schedule" });
    expect(transitionPublicPageLoader(navigation, end)).toBe(navigation);
  });

  it("shows loading feedback immediately when navigation is scheduled", () => {
    const hidden = createPublicPageLoaderState(false);
    const loading = transitionPublicPageLoader(hidden, { type: "schedule" });

    expect(loading).toEqual({ phase: "loading" });
  });

  it("moves an active navigation into its exit phase after route commit", () => {
    const loading = { phase: "loading" } as const;

    expect(transitionPublicPageLoader(loading, { type: "commit" })).toEqual({
      phase: "exiting"
    });
  });

  it("keeps duplicate lifecycle events idempotent", () => {
    for (const [state, event] of [
      [{ phase: "loading" }, { type: "schedule" }],
      [{ phase: "exiting" }, { type: "commit" }],
      [{ phase: "hidden" }, { type: "finish" }]
    ] as const) {
      expect(transitionPublicPageLoader(state, event)).toBe(state);
    }
  });

  it.each(["cancel", "disable", "finish"] as const)("%s always restores hidden state", (type) => {
    for (const phase of ["loading", "exiting"] as const) {
      expect(transitionPublicPageLoader({ phase }, { type })).toEqual({ phase: "hidden" });
    }
  });

  it("finishes only when the full loader layer animation ends", () => {
    const exiting = { phase: "exiting" } as const;
    const contentAnimation = {
      animationName: "public-loader-content-exit",
      pseudoElement: "::before",
      type: "animation-end"
    } satisfies PublicPageLoaderEvent;
    const layerAnimation = {
      animationName: "public-page-loader-module__public-loader-layer-exit",
      pseudoElement: "",
      type: "animation-end"
    } satisfies PublicPageLoaderEvent;

    expect(transitionPublicPageLoader(exiting, contentAnimation)).toBe(exiting);
    expect(transitionPublicPageLoader(exiting, layerAnimation)).toEqual({ phase: "hidden" });
  });
});
