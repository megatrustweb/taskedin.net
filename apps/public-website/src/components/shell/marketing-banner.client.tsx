"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";

import { marketingBannerDismissedKey } from "./marketing-banner-preference";

export interface MarketingBannerStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isMarketingBannerDismissed(storage: MarketingBannerStorage): boolean {
  try {
    return storage.getItem(marketingBannerDismissedKey) === "true";
  } catch {
    return false;
  }
}

export function dismissMarketingBanner(storage: MarketingBannerStorage): void {
  try {
    storage.setItem(marketingBannerDismissedKey, "true");
  } catch {
    // The banner can still be dismissed for this render when storage is unavailable.
  }
}

export interface MarketingBannerDocumentRoot {
  dataset: Record<string, string | undefined>;
}

export function writeMarketingBannerDismissedMarker(
  root: MarketingBannerDocumentRoot,
  dismissed: boolean
): void {
  root.dataset.marketingBannerDismissed = dismissed ? "true" : "false";
}

export function MarketingBanner({
  textColor,
  backgroundColor,
  dismissLabel,
  preview = false,
  text
}: Readonly<{
  dismissLabel: string;
  preview?: boolean;
  text: string;
  textColor?: string;
  backgroundColor?: string;
}>) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (preview) return;
    const sessionDismissed = isMarketingBannerDismissed(window.sessionStorage);
    writeMarketingBannerDismissedMarker(document.documentElement, sessionDismissed);
    setDismissed(sessionDismissed);
  }, [preview]);

  const onDismiss = () => {
    dismissMarketingBanner(window.sessionStorage);
    writeMarketingBannerDismissedMarker(document.documentElement, true);
    setDismissed(true);
  };

  return (
    <div
      className="shell-marketing-banner"
      data-marketing-banner="true"
      style={{ color: textColor, backgroundColor }}
      hidden={!preview && dismissed}
    >
      <div className="shell-container shell-marketing-banner__inner">
        <span aria-hidden="true" className="shell-marketing-banner__spacer" />
        <p>{text}</p>
        <button
          aria-label={dismissLabel}
          className="shell-marketing-banner__close"
          disabled={preview}
          onClick={preview ? undefined : onDismiss}
          type="button"
        >
          <X aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
