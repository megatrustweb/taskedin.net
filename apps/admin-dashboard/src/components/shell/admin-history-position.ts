"use client";

const historyPositionKey = "__taskedinAdminHistoryPosition";

export interface HistoryTraversal {
  from: number;
  to: number;
}

let currentPosition = 0;
let lastTraversal: HistoryTraversal | null = null;
let lastPopStateEvent: PopStateEvent | null = null;

export function historyRestorationDelta(traversal: HistoryTraversal | null): number | null {
  if (!traversal || traversal.from === traversal.to) return null;
  return traversal.from - traversal.to;
}

export function adminHistoryRestorationDelta(event: PopStateEvent): number | null {
  if (lastPopStateEvent === event) return historyRestorationDelta(lastTraversal);
  const nextPosition = historyPosition(event.state) ?? currentPosition - 1;
  return historyRestorationDelta({ from: currentPosition, to: nextPosition });
}

export function startAdminHistoryPositionTracking(): () => void {
  const originalPushState = window.history.pushState.bind(window.history);
  const originalReplaceState = window.history.replaceState.bind(window.history);
  currentPosition = historyPosition(window.history.state) ?? 0;
  lastTraversal = null;
  lastPopStateEvent = null;

  if (historyPosition(window.history.state) === null) {
    originalReplaceState(
      withHistoryPosition(window.history.state, currentPosition),
      "",
      window.location.href
    );
  }

  const trackedPushState = ((data: unknown, unused: string, url?: string | URL | null) => {
    currentPosition += 1;
    lastTraversal = null;
    lastPopStateEvent = null;
    originalPushState(withHistoryPosition(data, currentPosition), unused, url);
  }) as History["pushState"];
  const trackedReplaceState = ((data: unknown, unused: string, url?: string | URL | null) => {
    const livePosition = historyPosition(window.history.state) ?? currentPosition;
    originalReplaceState(withHistoryPosition(data, livePosition), unused, url);
  }) as History["replaceState"];
  window.history.pushState = trackedPushState;
  window.history.replaceState = trackedReplaceState;

  const recordTraversal = (event: PopStateEvent) => {
    const nextPosition = historyPosition(event.state) ?? currentPosition - 1;
    lastTraversal = { from: currentPosition, to: nextPosition };
    lastPopStateEvent = event;
    currentPosition = nextPosition;
  };
  window.addEventListener("popstate", recordTraversal);

  return () => {
    window.removeEventListener("popstate", recordTraversal);
    if (window.history.pushState === trackedPushState) {
      window.history.pushState = originalPushState;
    }
    if (window.history.replaceState === trackedReplaceState) {
      window.history.replaceState = originalReplaceState;
    }
    lastTraversal = null;
    lastPopStateEvent = null;
  };
}

function historyPosition(state: unknown): number | null {
  if (!state || typeof state !== "object" || Array.isArray(state)) return null;
  const value = (state as Record<string, unknown>)[historyPositionKey];
  return typeof value === "number" && Number.isSafeInteger(value) ? value : null;
}

function withHistoryPosition(state: unknown, position: number) {
  const record = state && typeof state === "object" && !Array.isArray(state) ? state : {};
  return { ...record, [historyPositionKey]: position };
}
