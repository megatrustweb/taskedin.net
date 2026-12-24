"use client";

import { useEffect, useRef, useState } from "react";

import { formatLocalizedNumber, localizeNumericText } from "../../lib/localized-number";
import type { SupportedLanguage } from "../../lib/types";

function formatMetricValue(value: number, language: SupportedLanguage) {
  return formatLocalizedNumber(value, language, { maximumFractionDigits: 0 });
}

function formatMetricDisplay(
  value: number,
  language: SupportedLanguage,
  prefix: string,
  suffix: string
) {
  const number = formatMetricValue(value, language);
  if (language === "ar" && !prefix && suffix.trim() === "+") {
    return localizeNumericText(`+${number}`, language);
  }
  return localizeNumericText(`${prefix}${number}${suffix}`, language);
}

export function LogoMetricCounter({
  language,
  prefix,
  suffix,
  value
}: Readonly<{
  language: SupportedLanguage;
  prefix: string;
  suffix: string;
  value: number;
}>) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const host = hostRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionDisabled = Boolean(host?.closest('.site-shell[data-motion-profile="off"]'));
    if (!host || reducedMotion || motionDisabled || typeof IntersectionObserver === "undefined") {
      setDisplayValue(value);
      return;
    }

    let frame = 0;
    let startedAt = 0;
    const animateCounter = () => {
      startedAt = 0;
      setDisplayValue(0);
      frame = window.requestAnimationFrame(function animate(timestamp) {
        if (!startedAt) startedAt = timestamp;
        const progress = Math.min(1, (timestamp - startedAt) / 1_100);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(Math.round(value * eased));
        if (progress < 1) frame = window.requestAnimationFrame(animate);
      });
    };
    const root = document.documentElement;
    if (root.dataset.thumbnailMotion) {
      const sync = () => {
        window.cancelAnimationFrame(frame);
        if (root.dataset.thumbnailMotion === "playing") animateCounter();
        else setDisplayValue(value);
      };
      sync();
      window.addEventListener("taskedin:thumbnail-motion", sync);
      return () => {
        window.removeEventListener("taskedin:thumbnail-motion", sync);
        window.cancelAnimationFrame(frame);
      };
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        animateCounter();
      },
      { threshold: 0.45 }
    );
    observer.observe(host);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [value]);

  const finalValue = formatMetricDisplay(value, language, prefix, suffix);
  const currentValue = formatMetricDisplay(displayValue, language, prefix, suffix);
  return (
    <span
      className="home-logo-metric__value cms-localized-number"
      dir="ltr"
      lang={language}
      ref={hostRef}
    >
      <span className="sr-only">{finalValue}</span>
      <span aria-hidden="true">{currentValue}</span>
    </span>
  );
}
