import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  dismissMarketingBanner,
  isMarketingBannerDismissed,
  MarketingBanner,
  type MarketingBannerStorage,
  writeMarketingBannerDismissedMarker
} from "./marketing-banner.client";

class MemoryStorage implements MarketingBannerStorage {
  readonly values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe("MarketingBanner", () => {
  it("keeps dismissal for the current browser session", () => {
    const storage = new MemoryStorage();

    expect(isMarketingBannerDismissed(storage)).toBe(false);
    dismissMarketingBanner(storage);
    expect(isMarketingBannerDismissed(storage)).toBe(true);
  });

  it("fails open when session storage is unavailable", () => {
    const unavailableStorage: MarketingBannerStorage = {
      getItem() {
        throw new Error("storage disabled");
      },
      setItem() {
        throw new Error("storage disabled");
      }
    };

    expect(isMarketingBannerDismissed(unavailableStorage)).toBe(false);
    expect(() => dismissMarketingBanner(unavailableStorage)).not.toThrow();
  });

  it("renders accessible server HTML visibly on the first paint", () => {
    const markup = renderToStaticMarkup(
      <MarketingBanner dismissLabel="Close announcement" text="A managed announcement" />
    );

    expect(markup).toContain('data-marketing-banner="true"');
    expect(markup).toContain("A managed announcement");
    expect(markup).toContain('aria-label="Close announcement"');
    expect(markup).not.toMatch(/data-marketing-banner="true"[^>]*\shidden(?:=|>)/);
  });

  it("keeps the banner present and prevents session dismissals in previews", () => {
    const markup = renderToStaticMarkup(
      <MarketingBanner dismissLabel="Close announcement" preview text="A managed announcement" />
    );
    expect(markup).toContain("A managed announcement");
    expect(markup).toMatch(/<button[^>]*\sdisabled/);
    expect(markup).not.toMatch(/data-marketing-banner="true"[^>]*\shidden/);
  });

  it("synchronizes the pre-paint dismissal marker for navigation within the session", () => {
    const root = { dataset: {} as Record<string, string> };

    writeMarketingBannerDismissedMarker(root, true);
    expect(root.dataset.marketingBannerDismissed).toBe("true");
    writeMarketingBannerDismissedMarker(root, false);
    expect(root.dataset.marketingBannerDismissed).toBe("false");
  });
});
