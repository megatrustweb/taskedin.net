"use client";

import { useEffect, useState } from "react";
import type { SupportedLanguage } from "../../lib/types";
import styles from "./maintenance-countdown.module.css";

export function remainingParts(instant: number, now: number) {
  const seconds = Math.ceil((instant - now) / 1000);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60
  ].map((part) => String(part).padStart(2, "0"));
}

export function MaintenanceCountdown({
  language,
  returnAt,
  serverTime,
  fallbackDate
}: Readonly<{
  language: SupportedLanguage;
  returnAt: string;
  serverTime: number;
  fallbackDate: string;
}>) {
  const instant = Date.parse(returnAt);
  const [clock, setClock] = useState({ now: serverTime, date: fallbackDate });
  useEffect(() => {
    if (!Number.isFinite(instant)) return;
    let timer: number;
    const date = new Intl.DateTimeFormat(language, {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(instant);
    function sync() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      setClock({ now, date });
      const remaining = instant - now;
      if (remaining > 0) timer = window.setTimeout(sync, remaining % 1000 || 1000);
      else document.removeEventListener("visibilitychange", sync);
    }
    timer = window.setTimeout(sync, 0);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [language, instant]);

  const parts = remainingParts(instant, clock.now);
  if (!parts) return null;
  const arabic = language === "ar";
  const labels = arabic
    ? ["يوم", "ساعة", "دقيقة", "ثانية"]
    : ["Days", "Hours", "Minutes", "Seconds"];
  return (
    <div className={styles.estimate}>
      <div
        className={styles.clock}
        data-long-days={parts[0].length > 3 ? "" : undefined}
        role="timer"
        aria-live="off"
        aria-label={arabic ? "الوقت المتبقي" : "Time remaining"}
      >
        {parts.map((part, i) => (
          <div key={labels[i]}>
            <strong dir="ltr">
              {part.split("").map((digit, n) => (
                <span key={n} className={styles.digit}>
                  {digit}
                  <span key={digit} aria-hidden>
                    {digit}
                  </span>
                </span>
              ))}
            </strong>
            <span>{labels[i]}</span>
          </div>
        ))}
      </div>
      <p>
        {arabic ? "موعد العودة المتوقع" : "Estimated return"} ·{" "}
        <time dateTime={returnAt}>{clock.date}</time>
      </p>
    </div>
  );
}
