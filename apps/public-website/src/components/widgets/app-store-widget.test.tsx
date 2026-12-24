import {
  defaultPublicWidgetPresentations,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import type { WidgetBlockProps } from "./widget-types";
import { AppStoreWidget } from "./app-store-widget";
import { preloadStoreFallingRays } from "../interaction/background-islands.client";

beforeAll(preloadStoreFallingRays);

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const iosUrl = "https://apps.apple.com/eg/app/taskedin/id1593347270";
const androidUrl = "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro";

function image(id: string, fileName: string, width: number, height: number): PublicMedia {
  return {
    altTextAr: "وسائط Taskedin",
    altTextEn: "Taskedin media",
    height,
    id,
    mimeType: "image/png",
    url: `https://cdn.example.test/${fileName}`,
    variants: [],
    width
  };
}

const media = [
  image("devices", "devices.png", 1200, 543),
  image("app-store-badge", "app-store.png", 172, 58),
  image("google-play-badge", "google-play.png", 172, 58)
];

function props(preset: "mobileShowcase" | "storeDownload"): WidgetBlockProps {
  return {
    bootstrap: {
      externalLinks: [
        {
          id: "app-store",
          key: "app_store",
          labelEn: "Download on the App Store",
          url: iosUrl
        },
        {
          id: "google-play",
          key: "google_play",
          labelEn: "Get it on Google Play",
          url: androidUrl
        }
      ],
      siteSettings: { siteUrl: "https://taskedin.example/" }
    },
    collections: {},
    language: "en",
    mediaById: new Map(media.map((item) => [item.id, item])),
    page: { id: "home" },
    widget: {
      id: pageWidgetId,
      key: "app_store_links",
      content: { qrLabel: "Scan to download", title: "Take Taskedin with you" },
      fallbackContent: {},
      config: {
        appStoreBadgeMediaId: "app-store-badge",
        appStoreExternalLinkKey: "app_store",
        googlePlayBadgeMediaId: "google-play-badge",
        googlePlayExternalLinkKey: "google_play",
        mediaId: "devices",
        qrCodeUrl: "https://attacker.example/direct"
      },
      presentation: {
        dispatch: "home",
        value: {
          ...defaultPublicWidgetPresentations.app_store_links,
          preset
        }
      }
    }
  } as unknown as WidgetBlockProps;
}

describe("AppStoreWidget tracked QR", () => {
  it("keeps the below-fold QR encoder server-only", () => {
    const source = readFileSync(new URL("./download-qr-code.tsx", import.meta.url), "utf8");
    const wrapper = readFileSync(new URL("./download-qr.tsx", import.meta.url), "utf8");

    expect(source).toContain('from "qrcode.react"');
    expect(source).not.toContain('"use client"');
    expect(wrapper).toContain('from "./download-qr-code"');
  });

  it("uses the stable Taskedin route while keeping both badge links direct", () => {
    const markup = renderToStaticMarkup(<AppStoreWidget {...props("mobileShowcase")} />);

    expect(markup).toContain('class="download-qr"');
    expect(markup).toContain(`href="https://taskedin.example/app-download/${pageWidgetId}"`);
    expect(markup).toContain('data-color-scheme-boundary="fixed-light"');
    expect(markup).toContain('data-qr-quiet-zone-modules="4"');
    expect(markup).toContain('fill="#ffffff"');
    expect(markup).toContain('fill="#24143f"');
    expect(markup).not.toContain("https://attacker.example/direct");
    expect(markup).toContain(`href="${iosUrl}"`);
    expect(markup).toContain(`href="${androidUrl}"`);
  });

  it.each(["ar", "en"] as const)("leaves unpublished QR previews unscannable in %s", (language) => {
    const input = props("mobileShowcase");
    input.widget.content.qrDescription = language === "ar" ? "حمّل التطبيق" : "Get the app";
    const markup = renderToStaticMarkup(
      <AppStoreWidget {...input} editorPreview language={language} />
    );
    expect(markup).toContain('data-preview-qr="true"');
    expect(markup).toContain(language === "ar" ? "حمّل التطبيق" : "Get the app");
    expect(markup).toContain(language === "ar" ? "عند نشر الصفحة" : "when the page is published");
    expect(markup).not.toContain("/app-download/");
    expect(markup).not.toContain("data-qr-quiet-zone-modules");
  });

  it("keeps tracking for the preview of a published Page", () => {
    const input = props("mobileShowcase");
    input.page.publishedAt = "2026-07-25T00:00:00Z";
    const markup = renderToStaticMarkup(<AppStoreWidget {...input} editorPreview />);
    expect(markup).toContain(`href="https://taskedin.example/app-download/${pageWidgetId}"`);
    expect(markup).not.toContain("data-preview-qr");
  });

  it("uses the Admin-selected link keys while retaining store artwork and analytics", () => {
    const input = props("mobileShowcase");
    const [apple, google] = input.bootstrap.externalLinks;
    input.widget.config.appStoreExternalLinkKey = "ios_eg";
    input.widget.config.googlePlayExternalLinkKey = "android_eg";
    input.bootstrap.externalLinks = [
      { ...google!, key: "android_eg", labelAr: "تحميل أندرويد", visibleInEn: false },
      { ...apple!, key: "ios_eg", labelAr: "تحميل آيفون" }
    ];
    const arabic = renderToStaticMarkup(<AppStoreWidget {...input} language="ar" />);
    expect(arabic).toContain('alt="تحميل آيفون"');
    expect(arabic).toContain('alt="تحميل أندرويد"');
    expect(arabic).toContain('data-analytics-event="app_store_click"');
    expect(arabic).toContain('data-analytics-event="google_play_click"');
    expect(arabic).toContain(`href="${iosUrl}"`);
    expect(arabic).toContain(`href="${androidUrl}"`);
    expect(arabic.indexOf(iosUrl)).toBeLessThan(arabic.indexOf(androidUrl));
    expect(arabic).toContain(`href="https://taskedin.example/app-download/${pageWidgetId}"`);

    const english = renderToStaticMarkup(<AppStoreWidget {...input} />);
    expect(english).toContain("download-on-the-app-store.svg");
    expect(english).not.toContain("get-it-on-google-play.png");
    expect(english).not.toContain(androidUrl);
  });

  it("does not render disabled or unsafe store links", () => {
    const input = props("mobileShowcase");
    input.bootstrap.externalLinks[0]!.isActive = false;
    input.bootstrap.externalLinks[1]!.url = "javascript:void(0)";
    const markup = renderToStaticMarkup(<AppStoreWidget {...input} />);
    expect(markup).not.toContain("home-store-badges");
    expect(markup).not.toContain(iosUrl);
  });

  it("renders managed wide device links after the copy and before the artwork", () => {
    const input = props("storeDownload");
    const widget = {
      ...input.widget,
      content: {
        ...input.widget.content,
        primaryCtaLabel: "Get iOS",
        secondaryCtaLabel: "Get Android"
      },
      config: {
        ...input.widget.config,
        primaryCtaExternalLinkKey: "app_store",
        secondaryCtaExternalLinkKey: "google_play"
      }
    };
    const markup = renderToStaticMarkup(<AppStoreWidget {...input} widget={widget} />);
    expect(markup).toContain(iosUrl);
    expect(markup).toContain(androidUrl);
    expect(markup.indexOf("Get iOS")).toBeGreaterThan(markup.indexOf("Take Taskedin"));
    expect(markup.indexOf("Get Android")).toBeGreaterThan(markup.indexOf("Get iOS"));
    expect(markup.indexOf("Get Android")).toBeLessThan(markup.indexOf("home-app-layout__media"));
    expect(markup).not.toContain("home-store-badges");
  });

  it("renders seeded device artwork and Falling Rays without a QR or coded mockups", () => {
    const markup = renderToStaticMarkup(<AppStoreWidget {...props("storeDownload")} />);

    expect(markup).not.toContain('class="download-qr"');
    expect(markup).toContain('class="home-store-download__backdrop"');
    expect(markup).toContain('class="home-store-falling-rays"');
    expect(markup).toContain('data-falling-rays-load-state="deferred"');
    expect(markup).toContain('data-falling-rays-state="disabled"');
    expect(markup).not.toContain('class="home-hero__sine-grid"');
    expect(markup).not.toContain('class="home-hero__shape"');
    expect(markup).toContain('src="https://cdn.example.test/devices.png"');
    expect(markup).not.toContain('src="https://cdn.example.test/app-store.png"');
    expect(markup).not.toContain('src="https://cdn.example.test/google-play.png"');
    expect(markup).not.toContain("device-panel");
    expect(markup).not.toContain("device-cluster");
  });
});
