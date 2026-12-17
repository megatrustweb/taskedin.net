import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OfficialStoreBadge } from "./official-store-badge";

describe("OfficialStoreBadge", () => {
  it.each([
    [
      "app-store" as const,
      "Download on the App Store",
      "/brand/store-badges/download-on-the-app-store.svg",
      "120",
      "home-store-badge-artwork--app-store"
    ],
    [
      "google-play" as const,
      "Get it on Google Play",
      "/brand/store-badges/get-it-on-google-play.png",
      "103",
      "home-store-badge-artwork--google-play"
    ]
  ])("renders direction-isolated official %s artwork", (store, alt, src, width, className) => {
    const markup = renderToStaticMarkup(<OfficialStoreBadge alt={alt} store={store} />);

    expect(markup).toContain(`alt="${alt}"`);
    expect(markup).toContain(`src="${src}"`);
    expect(markup).toContain(`width="${width}"`);
    expect(markup).toContain('height="40"');
    expect(markup).toContain(`home-store-badge-artwork ${className}`);
    expect(markup).toContain('dir="ltr"');
  });
});
