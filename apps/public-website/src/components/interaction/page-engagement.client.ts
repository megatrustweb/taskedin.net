"use client";

import { useEffect, useState } from "react";

const PAGE_ENGAGEMENT_EVENTS = ["pointerdown", "keydown", "scroll"] as const;
const PASSIVE_EVENT_OPTIONS = { passive: true } as const;

type PageEngagementTarget = Pick<EventTarget, "addEventListener" | "removeEventListener">;

export function registerPageEngagement(
  target: PageEngagementTarget,
  onEngaged: () => void
): () => void {
  let listening = true;
  const removeListeners = () => {
    if (!listening) return;
    listening = false;
    for (const eventName of PAGE_ENGAGEMENT_EVENTS) {
      target.removeEventListener(eventName, engage, false);
    }
  };
  const engage: EventListener = () => {
    removeListeners();
    onEngaged();
  };

  for (const eventName of PAGE_ENGAGEMENT_EVENTS) {
    target.addEventListener(eventName, engage, PASSIVE_EVENT_OPTIONS);
  }

  return removeListeners;
}

export function usePageEngagement() {
  const [engaged, setEngaged] = useState(false);

  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) {
      setEngaged(true);
      return;
    }
    return registerPageEngagement(window, () => setEngaged(true));
  }, []);

  return engaged;
}
