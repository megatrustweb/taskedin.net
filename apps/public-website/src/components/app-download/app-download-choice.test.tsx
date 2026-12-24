import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppDownloadChoice } from "./app-download-choice";

const iosUrl = "https://apps.apple.com/eg/app/taskedin/id1593347270";
const androidUrl = "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro";

describe("AppDownloadChoice", () => {
  it("renders one semantic localized chooser with both official destinations", () => {
    const markup = renderToStaticMarkup(
      <AppDownloadChoice androidUrl={androidUrl} iosUrl={iosUrl} />
    );

    expect(markup).toContain("Choose your store");
    expect(markup).not.toContain("اختر متجر التطبيقات");
    expect(markup).toContain(`href="${iosUrl}"`);
    expect(markup).toContain(`href="${androidUrl}"`);
    expect(markup).toContain("/brand/store-badges/download-on-the-app-store.svg");
    expect(markup).toContain("/brand/store-badges/get-it-on-google-play.png");
    expect(markup).not.toContain("/brand/taskedin-favicon.png");
    expect(markup).toContain('href="/"');
    expect(markup).toMatch(/<main[^>]*dir="ltr"[^>]*lang="en"/);
    const arabic = renderToStaticMarkup(
      <AppDownloadChoice androidUrl={androidUrl} iosUrl={iosUrl} language="ar" />
    );
    expect(arabic).toContain('dir="rtl"');
    expect(arabic).toContain("اختر متجر التطبيقات");
    expect(arabic).not.toContain("Choose your store");
  });

  it("renders a branded link-only unavailable state without external store links", () => {
    const markup = renderToStaticMarkup(<AppDownloadChoice />);

    expect(markup).toContain("Download temporarily unavailable");
    expect(markup).not.toContain("التحميل غير متاح مؤقتًا");
    expect(markup).toContain('href="/"');
    expect(markup).not.toContain("apps.apple.com");
    expect(markup).not.toContain("play.google.com");
    expect(markup).not.toContain("store-badges");
  });

  it("uses semantic page, card, shadow, text, and focus roles around fixed store artwork", () => {
    const css = readFileSync(new URL("./app-download-choice.module.css", import.meta.url), "utf8");
    expect(css).toContain("var(--color-surface-soft)");
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("box-shadow: var(--shadow-floating)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
    expect(css).toContain("background: #080808");
  });
});
