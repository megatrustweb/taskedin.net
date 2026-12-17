"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { activateTracking, trackEvent, type TrackingScope } from "../lib/analytics";

type AnalyticsParams = Record<string, string | number | boolean | undefined>;

export function parseAnalyticsParams(value: string | undefined): AnalyticsParams {
  if (!value) return {};
  try {
    const candidate: unknown = JSON.parse(value);
    if (
      typeof candidate !== "object" ||
      candidate === null ||
      Array.isArray(candidate) ||
      Object.values(candidate).some(
        (item) => typeof item !== "string" && typeof item !== "number" && typeof item !== "boolean"
      )
    ) {
      return {};
    }
    return candidate as AnalyticsParams;
  } catch {
    return {};
  }
}

export function AnalyticsClickBridge({ groups, ga4, gtm, language, purpose }: TrackingScope) {
  const pathname = usePathname();
  const previous = useRef<string | undefined>(undefined);
  const sentDepths = useRef(new Set<number>());
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin-preview")) return;
    const dispose = activateTracking({ groups, ga4, gtm, language, purpose });
    if (previous.current !== pathname) {
      previous.current = pathname;
      sentDepths.current.clear();
      trackEvent("page_view");
    }
    function trackAnalyticsLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || !(event.target instanceof Element))
        return;
      const link = event.target.closest<HTMLElement>("[data-analytics-event]");
      const eventName = link?.dataset.analyticsEvent;
      if (eventName) {
        trackEvent(eventName, parseAnalyticsParams(link.dataset.analyticsParams));
        return;
      }
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || !["http:", "https:"].includes(anchor.protocol))
        return;
      trackEvent("navigation_click", {
        link_type: anchor.origin === location.origin ? "internal" : "external",
        placement: anchor.closest("header")
          ? "header"
          : anchor.closest("footer")
            ? "footer"
            : "content"
      });
    }
    let frame = 0;
    function checkDepth() {
      frame = 0;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      if (height <= 0) return;
      const depth = (100 * window.scrollY) / height;
      for (const threshold of [25, 50, 75, 90]) {
        if (depth < threshold || sentDepths.current.has(threshold)) continue;
        sentDepths.current.add(threshold);
        trackEvent("scroll_depth", { percent_scrolled: threshold });
      }
      if (sentDepths.current.size === 4) window.removeEventListener("scroll", scroll);
    }
    function scroll() {
      if (!frame) frame = requestAnimationFrame(checkDepth);
    }
    if (groups.includes("engagement") && sentDepths.current.size < 4)
      window.addEventListener("scroll", scroll, { passive: true });
    // Next Link prevents the default during bubbling for client navigation.
    document.addEventListener("click", trackAnalyticsLink, true);
    return () => {
      dispose();
      document.removeEventListener("click", trackAnalyticsLink, true);
      window.removeEventListener("scroll", scroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pathname, groups, ga4, gtm, language, purpose]);

  return null;
}
