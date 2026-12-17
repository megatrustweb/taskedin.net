"use client";

import { useEffect, useRef, useState } from "react";

const TURNSTILE_SCRIPT_ID = "taskedin-turnstile-api";
const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
  remove(widgetId: string): void;
  render(
    container: HTMLElement,
    options: {
      action: string;
      callback(token: string): void;
      "error-callback"(): void;
      "expired-callback"(): void;
      sitekey: string;
    }
  ): string;
};

type TurnstileWindow = Window & { turnstile?: TurnstileApi };

let apiPromise: Promise<TurnstileApi> | undefined;

function ensureTurnstileApi(): Promise<TurnstileApi> {
  const browserWindow = window as TurnstileWindow;
  if (browserWindow.turnstile) return Promise.resolve(browserWindow.turnstile);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");
    const onLoad = () => {
      if (!browserWindow.turnstile) return onError();
      clearTimeout(timeout);
      resolve(browserWindow.turnstile);
    };
    const onError = () => {
      clearTimeout(timeout);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
      script.remove();
      reject(new Error("Turnstile could not be loaded."));
    };
    const timeout = window.setTimeout(onError, 15000);

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.async = true;
      script.defer = true;
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_URL;
      document.head.append(script);
    }
  }).catch((error) => {
    apiPromise = undefined;
    throw error;
  });

  return apiPromise;
}

export interface TurnstileCaptchaProps {
  language?: "ar" | "en";
  action: string;
  onTokenChange(token: string): void;
  resetVersion: number;
  siteKey: string;
}

export function TurnstileCaptcha({
  action,
  language = "en",
  onTokenChange,
  resetVersion,
  siteKey
}: Readonly<TurnstileCaptchaProps>) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    let widgetId: string | undefined;
    const failedCheck = () => {
      if (cancelled) return;
      onTokenChange("");
      setFailed(true);
    };
    const renderChallenge = async () => {
      try {
        const api = await ensureTurnstileApi();
        if (cancelled || !mount.isConnected) return;
        widgetId = api.render(mount, {
          action,
          callback: (token) => {
            if (cancelled) return;
            setFailed(false);
            onTokenChange(token);
          },
          "error-callback": failedCheck,
          "expired-callback": failedCheck,
          sitekey: siteKey
        });
      } catch {
        failedCheck();
      }
    };

    if (!("IntersectionObserver" in window)) {
      void renderChallenge();
      return () => {
        cancelled = true;
        const api = (window as TurnstileWindow).turnstile;
        if (api && widgetId) api.remove(widgetId);
        mount.replaceChildren();
      };
    }

    let started = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((entry) => entry.isIntersecting)) return;
        started = true;
        observer.disconnect();
        void renderChallenge();
      },
      { rootMargin: "320px" }
    );
    observer.observe(mount);

    return () => {
      cancelled = true;
      observer.disconnect();
      const api = (window as TurnstileWindow).turnstile;
      if (api && widgetId) api.remove(widgetId);
      mount.replaceChildren();
    };
  }, [action, onTokenChange, resetVersion, siteKey, attempt]);

  return (
    <>
      <div
        className="contact-form__captcha-mount"
        data-turnstile-captcha="pending"
        ref={mountRef}
      />
      {failed && (
        <div className="contact-form__status contact-form__status--error" role="alert">
          {language === "ar" ? "تعذّر التحقق أو انتهت صلاحيته." : "Verification failed or expired."}{" "}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {language === "ar" ? "إعادة المحاولة" : "Retry verification"}
          </button>
        </div>
      )}
    </>
  );
}
