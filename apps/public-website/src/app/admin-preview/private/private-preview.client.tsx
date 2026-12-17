"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SupportedLanguage } from "../../../lib/types";

interface Preview {
  language: SupportedLanguage;
  expiresAt: number;
  content: ReactNode;
  title: string;
  description: string;
  socialTitle: string;
  socialDescription: string;
}

const messages = {
  ar: {
    loading: "جارٍ فتح المعاينة الخاصة…",
    expired: "المعاينة غير متاحة أو انتهت صلاحيتها. افتح معاينة جديدة من محرر الصفحة."
  },
  en: {
    loading: "Opening private preview…",
    expired: "This preview is unavailable or has expired. Open a new preview from the page editor."
  }
};

export function PrivatePreview({
  language,
  previewAction
}: {
  language: SupportedLanguage;
  previewAction: (token: string) => Promise<Preview | null>;
}) {
  const [preview, setPreview] = useState<Preview | null>();
  const request = useRef<Promise<Preview | null> | null>(null);
  useEffect(() => {
    let active = true;
    const token = window.location.hash.slice(1);
    if (!/^[a-zA-Z0-9_-]{43}$/u.test(token)) {
      setPreview(null);
      return;
    }
    request.current ??= previewAction(token);
    void request.current.then(
      (result) => {
        if (active) setPreview(result && result.expiresAt > Date.now() ? result : null);
      },
      () => {
        if (active) setPreview(null);
      }
    );
    return () => {
      active = false;
    };
  }, [previewAction]);

  useEffect(() => {
    if (!preview) return;
    const clear = () => {
      request.current = null;
      setPreview(null);
    };
    const expire = () => {
      if (Date.now() >= preview.expiresAt) clear();
    };
    const timer = window.setTimeout(clear, Math.max(0, preview.expiresAt - Date.now()));
    window.addEventListener("pageshow", expire);
    document.addEventListener("visibilitychange", expire);
    // Include forms mounted in portals and prevent handlers from reaching live APIs.
    const blockSubmit = (event: SubmitEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    document.addEventListener("submit", blockSubmit, true);
    const navigatePreview = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      // A normal fragment jump would discard the capability on refresh or locale change.
      const anchor = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (anchor) {
        event.preventDefault();
        const heading = document.getElementById(anchor.hash.slice(1));
        if (!heading) return;
        if (!heading.hasAttribute("tabindex") && heading.tabIndex < 0) {
          heading.tabIndex = -1;
          heading.addEventListener("blur", () => heading.removeAttribute("tabindex"), {
            once: true
          });
        }
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth"
        });
        return;
      }
      const link = event.target.closest<HTMLAnchorElement>(
        'a[href^="/admin-preview/private?lang="]'
      );
      if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const target = new URL(location.href);
      target.searchParams.set("lang", preview.language === "ar" ? "en" : "ar");
      location.assign(target.href);
    };
    document.addEventListener("click", navigatePreview, true);
    return () => {
      document.removeEventListener("click", navigatePreview, true);
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", expire);
      document.removeEventListener("visibilitychange", expire);
      document.removeEventListener("submit", blockSubmit, true);
    };
  }, [preview]);

  if (!preview)
    return (
      <main className="section">
        <p className="container narrow" role="status">
          {preview === undefined ? messages[language].loading : messages[language].expired}
        </p>
      </main>
    );

  return (
    <>
      <title>{preview.title}</title>
      <meta name="description" content={preview.description} />
      <meta property="og:title" content={preview.socialTitle} />
      <meta property="og:description" content={preview.socialDescription} />
      {preview.content}
    </>
  );
}
