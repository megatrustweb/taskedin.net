"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { SupportedLanguage } from "../../lib/types";
import type { PreviewCache } from "./preview-page";

const cardSelector = "[data-link-preview]";

function textLink(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const link = target.closest("a[href]:not([download])");
  if (
    !(link instanceof HTMLAnchorElement) ||
    link.closest(
      '[inert], [hidden], [aria-hidden="true"], [aria-disabled="true"], [data-contact-dock], .shell-header-tool, .home-pricing__module, [contenteditable="true"]'
    ) ||
    !link.textContent?.trim() ||
    !/^https?:$/.test(link.protocol) ||
    !link.getAttribute("href")?.trim() ||
    link.getAttribute("href")?.trim().startsWith("#")
  ) {
    return null;
  }
  return link;
}

export function LinkPreviews({ language }: Readonly<{ language: SupportedLanguage }>) {
  const [card, setCard] = useState<ReactNode>(null);

  useEffect(() => {
    if (window.self !== window.top) return;
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true };
    const cache: PreviewCache = new Map();
    let current: HTMLAnchorElement | null = null;
    let openTimer: number | undefined;
    let leaveTimer: number | undefined;
    let visible = false;

    function close() {
      if (!current) return;
      window.clearTimeout(openTimer);
      window.clearTimeout(leaveTimer);
      current = null;
      visible = false;
      setCard(null);
    }

    function enter(link: HTMLAnchorElement) {
      window.clearTimeout(leaveTimer);
      if (current === link) return;
      close();
      current = link;
      const href = link.href;
      const intent = window.setTimeout(async () => {
        try {
          const { LinkPreviewCard } = await import("./link-preview-card");
          if (current !== link || openTimer !== intent || !link.isConnected || href !== link.href)
            return;
          visible = true;
          setCard(<LinkPreviewCard key={href} link={link} language={language} cache={cache} />);
        } catch {
          // The original anchor remains usable even if the optional chunk is offline.
          if (current === link && openTimer === intent) close();
        }
      }, 360);
      openTimer = intent;
    }

    document.addEventListener(
      "pointerover",
      (event) => {
        if (event.pointerType === "touch" || event.buttons) return;
        if (event.target instanceof Element && event.target.closest(cardSelector)) {
          window.clearTimeout(leaveTimer);
          return;
        }
        const link = textLink(event.target);
        if (link && !(event.relatedTarget instanceof Node && link.contains(event.relatedTarget)))
          enter(link);
      },
      options
    );
    document.addEventListener(
      "pointerout",
      (event) => {
        if (!current || event.pointerType === "touch") return;
        if (
          !(event.target instanceof Element) ||
          (!current.contains(event.target) && !event.target.closest(cardSelector))
        )
          return;
        const next = event.relatedTarget;
        if (next instanceof Element && (current.contains(next) || next.closest(cardSelector)))
          return;
        if (current.matches(":focus-visible")) return;
        if (!visible) return close();
        window.clearTimeout(leaveTimer);
        leaveTimer = window.setTimeout(close, 150);
      },
      options
    );
    document.addEventListener(
      "focusin",
      (event) => {
        const link = textLink(event.target);
        if (link?.matches(":focus-visible")) enter(link);
      },
      options
    );
    document.addEventListener(
      "focusout",
      (event) => {
        if (current === event.target) close();
      },
      options
    );
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") close();
      },
      options
    );
    document.addEventListener("pointerdown", close, options);
    document.addEventListener("click", close, options);
    document.addEventListener(
      "scroll",
      (event) => {
        if (!current || (!visible && current.matches(":focus-visible"))) return;
        if (
          event.target === document ||
          (event.target instanceof Element && event.target.contains(current))
        )
          close();
      },
      options
    );
    window.addEventListener("blur", close, options);
    window.addEventListener("resize", close, options);
    window.addEventListener("pagehide", close, options);
    return () => {
      controller.abort();
      cache.clear();
      close();
    };
  }, [language]);
  return card;
}
