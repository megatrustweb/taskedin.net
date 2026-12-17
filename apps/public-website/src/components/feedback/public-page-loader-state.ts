import type { PublicPageLoaderPhase } from "./public-page-loader";

export type PublicPageLoaderLifecyclePhase = PublicPageLoaderPhase;

export type PublicPageLoaderState = Readonly<{
  phase: PublicPageLoaderLifecyclePhase;
  initial?: true;
}>;

export type PublicPageLoaderEvent =
  | Readonly<{
      type: "cancel" | "commit" | "disable" | "finish" | "schedule";
    }>
  | Readonly<{
      animationName: string;
      pseudoElement: string;
      type: "animation-end";
    }>;

export function createPublicPageLoaderState(enabled: boolean): PublicPageLoaderState {
  return enabled ? { phase: "loading", initial: true } : { phase: "hidden" };
}

export function transitionPublicPageLoader(
  state: PublicPageLoaderState,
  event: PublicPageLoaderEvent
): PublicPageLoaderState {
  switch (event.type) {
    case "schedule":
      return state.initial || state.phase === "hidden" ? { phase: "loading" } : state;
    case "commit":
      return state.phase === "loading" ? { ...state, phase: "exiting" } : state;
    case "animation-end":
      return (state.initial || state.phase === "exiting") &&
        event.pseudoElement === "" &&
        event.animationName.includes("public-loader-layer-exit")
        ? { phase: "hidden" }
        : state;
    case "cancel":
    case "disable":
    case "finish":
      return state.phase === "hidden" ? state : { phase: "hidden" };
  }
}
