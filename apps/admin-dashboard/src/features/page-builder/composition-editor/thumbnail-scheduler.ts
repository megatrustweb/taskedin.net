import { useEffect, useRef, useState, type RefObject } from "react";

// Do not let a burst of full preview documents contend with scrolling. A
// started document stays mounted, even if its card leaves the visible area.
export function createThumbnailQueue(limit: number) {
  const waiting = new Set<() => void>();
  let active = 0;
  function advance() {
    while (waiting.size && active < limit) {
      const next = waiting.values().next().value;
      if (!next) break;
      waiting.delete(next);
      active++;
      next();
    }
  }
  return (start: () => void) => {
    let finished = false;
    waiting.add(start);
    advance();
    return () => {
      if (finished) return;
      finished = true;
      if (!waiting.delete(start)) active--;
      advance();
    };
  };
}
const scheduleDocument = createThumbnailQueue(2);

export function useThumbnailViewport(documentSlot: boolean) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const release = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let timer: number | undefined;
    let timeout: number | undefined;
    function start() {
      observer?.disconnect();
      setShouldLoad(true);
    }
    function request() {
      if (!documentSlot) return start();
      release.current = scheduleDocument(() => {
        start();
        // A failed external preview must not starve the rest of the grid.
        timeout = window.setTimeout(() => release.current?.(), 15000);
      });
    }
    const cancel = () => {
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
      release.current?.();
      release.current = undefined;
    };
    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              cancel();
              if (entries.at(-1)?.isIntersecting) {
                timer = window.setTimeout(request, documentSlot ? 70 : 45);
              }
            },
            { rootMargin: documentSlot ? "0px" : "80px" }
          )
        : undefined;
    if (observer) observer.observe(root);
    else request();
    return () => {
      observer?.disconnect();
      cancel();
    };
  }, [documentSlot]);
  return { rootRef, shouldLoad, release };
}

export function useThumbnailHover(
  iframe: RefObject<HTMLIFrameElement | null>,
  origin: string,
  ready: boolean
) {
  useEffect(() => {
    const frame = iframe.current;
    const card = frame?.closest<HTMLElement>(".block-picker-card, .blocks-grid-card");
    if (!ready || !frame || !card || origin === "null") return;
    const pointer = window.matchMedia(
      "(any-hover: hover) and (prefers-reduced-motion: no-preference)"
    );
    let timer: number | undefined;
    let playing = false;
    const send = (next: boolean) => {
      if (next === playing) return;
      playing = next;
      frame.contentWindow?.postMessage({ type: "taskedin:thumbnail-motion", playing }, origin);
    };
    function update() {
      window.clearTimeout(timer);
      if (!document.hidden && pointer.matches && card?.matches(":hover")) {
        timer = window.setTimeout(() => send(true), 115);
      } else send(false);
    }
    card.addEventListener("pointerenter", update);
    card.addEventListener("pointerleave", update);
    pointer.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      window.clearTimeout(timer);
      send(false);
      card.removeEventListener("pointerenter", update);
      card.removeEventListener("pointerleave", update);
      pointer.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [iframe, origin, ready]);
}
