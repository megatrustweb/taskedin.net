import {
  defaultPublicHeaderConfig,
  defaultPublicNavigationMetadata,
  defaultPublicTheme
} from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeAll, describe, expect, it } from "vitest";

import type { PublicBootstrap, PublicNavigationItem, PublicPage } from "../lib/types";
import { PublicShell } from "./public-shell";
import { preloadStellarBackground } from "./interaction/background-islands.client";
import { PublicColorSchemeProvider } from "./shell/public-color-scheme-provider.client";

beforeAll(preloadStellarBackground);

function renderPublicShell(shell: ReactElement) {
  return renderToStaticMarkup(
    <PublicColorSchemeProvider initialPreference="system">{shell}</PublicColorSchemeProvider>
  );
}

function nav(
  id: string,
  labelAr: string,
  labelEn: string,
  overrides: Partial<PublicNavigationItem> = {}
): PublicNavigationItem {
  return {
    children: [],
    id,
    labelAr,
    labelEn,
    metadata: defaultPublicNavigationMetadata,
    ordering: 0,
    ...overrides
  };
}

const page: PublicPage = {
  id: "home",
  purpose: "HOME",
  slugAr: "الرئيسية",
  slugEn: "home",
  titleAr: "الرئيسية",
  titleEn: "Home"
};

const navigation = [
  nav("features", "الميزات", "Features", {
    children: [
      nav("reports", "التقارير", "Reports", {
        metadata: { ...defaultPublicNavigationMetadata, iconMediaId: "menu-image" },
        children: [nav("live", "التقارير المباشرة", "Live reports", { url: "/live-reports" })]
      })
    ],
    metadata: {
      badge: { ar: "مميز", en: "Featured" },
      columns: 2,
      featuredMediaId: "menu-image",
      presentation: "megaMenu",
      version: 1
    },
    pageId: "features-page",
    urlAr: "/features",
    urlEn: "/en/features"
  })
];

const bootstrap: PublicBootstrap = {
  branding: {
    brandNameAr: "تاسكدإن",
    brandNameEn: "Taskedin",
    contactDisplayValues: {
      email: "hello@taskedin.com",
      phone: "+1 (800) TASKEDIN"
    },
    lightLogoMediaId: "header-logo",
    primaryLogoMediaId: "logo"
  },
  defaultLanguage: "ar",
  externalLinks: [
    {
      id: "trial",
      key: "free_trial",
      labelAr: "ابدأ تجربتك",
      labelEn: "Start free trial",
      openInNewTab: true,
      url: "https://example.com/trial",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "unsafe",
      key: "unsafe",
      labelAr: "غير آمن",
      labelEn: "Unsafe",
      url: "javascript:alert(1)",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "linkedin",
      key: "linkedin",
      labelAr: "لينكدإن",
      labelEn: "LinkedIn",
      openInNewTab: true,
      url: "https://www.linkedin.com/company/taskedin/",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "tiktok",
      key: "tiktok",
      labelAr: "تيك توك",
      labelEn: "TikTok",
      openInNewTab: true,
      url: "https://www.tiktok.com/@taskedin.app",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "instagram",
      key: "instagram",
      labelAr: "إنستغرام",
      labelEn: "Instagram",
      openInNewTab: true,
      url: "https://www.instagram.com/taskedin.app/",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "facebook",
      key: "facebook",
      labelAr: "فيسبوك",
      labelEn: "Facebook",
      openInNewTab: true,
      url: "https://www.facebook.com/taskedin.net",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "google-play",
      key: "google_play",
      labelAr: "Google Play",
      labelEn: "Google Play",
      openInNewTab: true,
      url: "https://play.google.com/store/apps/details?id=taskedin",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "app-store",
      key: "app_store",
      labelAr: "App Store",
      labelEn: "App Store",
      openInNewTab: true,
      url: "https://apps.apple.com/app/taskedin",
      visibleInAr: true,
      visibleInEn: true
    }
  ],
  footer: [
    {
      contentAr: {
        navigationGroups: [
          {
            id: "product",
            items: [
              {
                id: "live-link",
                label: { ar: "التقارير المباشرة", en: "Live reports" },
                navigationItemId: "live"
              }
            ],
            title: { ar: "المنتج", en: "Product" }
          }
        ],
        policyGroups: [
          {
            id: "policy",
            items: [
              {
                id: "policy-live",
                label: { ar: "سياسة التقارير", en: "Reports policy" },
                navigationItemId: "live"
              }
            ],
            title: { ar: "السياسات", en: "Policies" }
          }
        ],
        platformLinks: [
          {
            externalLinkKey: "google_play",
            id: "footer-google-play",
            label: { ar: "Google Play", en: "Google Play" }
          },
          {
            externalLinkKey: "app_store",
            id: "footer-app-store",
            label: { ar: "App Store", en: "App Store" }
          }
        ],
        socialLinks: [
          {
            externalLinkKey: "linkedin",
            id: "footer-linkedin",
            label: { ar: "لينكدإن", en: "LinkedIn" }
          },
          {
            externalLinkKey: "instagram",
            id: "footer-instagram",
            label: { ar: "إنستغرام", en: "Instagram" }
          },
          {
            externalLinkKey: "tiktok",
            id: "footer-tiktok",
            label: { ar: "تيك توك", en: "TikTok" }
          },
          {
            externalLinkKey: "facebook",
            id: "footer-facebook",
            label: { ar: "فيسبوك", en: "Facebook" }
          }
        ],
        version: 1
      },
      contentEn: {
        platformLinks: [
          {
            externalLinkKey: "google_play",
            id: "footer-google-play",
            label: { ar: "Google Play", en: "Google Play" }
          },
          {
            externalLinkKey: "app_store",
            id: "footer-app-store",
            label: { ar: "App Store", en: "App Store" }
          }
        ],
        socialLinks: [
          {
            externalLinkKey: "linkedin",
            id: "footer-linkedin",
            label: { ar: "لينكدإن", en: "LinkedIn" }
          },
          {
            externalLinkKey: "instagram",
            id: "footer-instagram",
            label: { ar: "إنستغرام", en: "Instagram" }
          },
          {
            externalLinkKey: "tiktok",
            id: "footer-tiktok",
            label: { ar: "تيك توك", en: "TikTok" }
          },
          {
            externalLinkKey: "facebook",
            id: "footer-facebook",
            label: { ar: "فيسبوك", en: "Facebook" }
          }
        ],
        version: 1
      },
      id: "structured",
      ordering: 1,
      titleAr: "التذييل",
      titleEn: "Footer"
    },
    {
      contentAr: "محتوى قديم مزروع",
      contentEn: "Seeded legacy content",
      id: "legacy-string",
      ordering: 2,
      titleAr: "معلومات",
      titleEn: "Information"
    },
    {
      contentAr: {
        links: [
          { labelAr: "رابط قديم آمن", labelEn: "Safe legacy link", url: "/legacy" },
          { labelAr: "رابط غير آمن", labelEn: "Unsafe legacy link", url: "javascript:alert(1)" }
        ]
      },
      contentEn: { links: [] },
      id: "legacy-links",
      ordering: 3,
      titleAr: "روابط قديمة",
      titleEn: "Legacy links"
    },
    {
      contentAr: [],
      contentEn: [],
      id: "empty",
      ordering: 4,
      titleAr: "عنوان بلا محتوى",
      titleEn: "Empty heading"
    }
  ],
  header: {
    ...defaultPublicHeaderConfig,
    actions: [
      {
        emphasis: "primary",
        externalLinkKey: "free_trial",
        id: "trial",
        label: { ar: "ابدأ تجربتك", en: "Start free trial" },
        visibility: { ar: true, en: true }
      },
      {
        emphasis: "text",
        externalLinkKey: "unsafe",
        id: "unsafe",
        label: { ar: "غير آمن", en: "Unsafe" },
        visibility: { ar: true, en: true }
      },
      {
        emphasis: "secondary",
        id: "contact",
        label: { ar: "تواصل معنا", en: "Contact us" },
        link: "/contact-us",
        visibility: { ar: true, en: true }
      }
    ],
    mobileMenuLabel: { ar: "فتح القائمة", en: "Open menu" },
    bannerText: {
      ar: "حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن.",
      en: "Turn daily work into clear, measurable progress with Taskedin."
    }
  },
  media: [
    {
      altTextAr: "شعار تاسكدإن الأفقي",
      altTextEn: "Taskedin horizontal logo",
      height: 132,
      id: "header-logo",
      mimeType: "image/png",
      url: "/uploads/header-logo.png",
      variants: [],
      width: 483
    },
    {
      altTextAr: "شعار تاسكدإن",
      altTextEn: "Taskedin logo",
      height: 64,
      id: "logo",
      mimeType: "image/png",
      url: "/uploads/logo.png",
      variants: [],
      width: 190
    },
    {
      altTextAr: "عرض الميزات",
      altTextEn: "Features preview",
      height: 88,
      id: "menu-image",
      mimeType: "image/png",
      url: "/uploads/menu.png",
      variants: [],
      width: 152
    }
  ],
  navigation: [
    nav("home-navigation", "الرئيسية", "Home", {
      ordering: 0,
      pageId: "home",
      urlAr: "/",
      urlEn: "/en"
    }),
    ...navigation.map((item) => ({ ...item, ordering: 1 }))
  ],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

describe("PublicShell server rendering", () => {
  it("renders the complete localized CMS shell before hydration without unsafe or placeholder anchors", () => {
    const html = renderPublicShell(
      <PublicShell bootstrap={bootstrap} language="ar" page={page}>
        <p>محتوى الصفحة</p>
      </PublicShell>
    );

    expect(html).toContain('dir="rtl"');
    expect(html).toContain('lang="ar"');
    expect(html).toContain('data-motion-profile="standard"');
    expect(html).toContain('class="shell-brand" href="/"');
    expect(html).toContain('data-scroll-state="top"');
    expect(html).toContain('class="shell-marketing-banner"');
    expect(html).toContain('data-marketing-banner="true"');
    expect(html).not.toMatch(/data-marketing-banner="true"[^>]*\shidden(?:=|>)/);
    expect(html).toContain("حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن.");
    expect(html).toContain('aria-label="إغلاق الإعلان"');
    expect(html).not.toContain('class="shell-utility__contacts"');
    expect(html).not.toContain('href="tel:+1800TASKEDIN"');
    expect(html).not.toContain('href="mailto:hello@taskedin.com"');
    expect(html).toContain('aria-current="page"');
    expect(html.match(/data-media-id="header-logo"/g)).toHaveLength(2);
    expect(html).not.toContain('data-media-id="logo"');
    expect(html).not.toContain('class="shell-brand__wordmark"');
    expect(html).toContain('alt="شعار تاسكدإن الأفقي"');
    expect(html).toContain("التبديل إلى الإنجليزية");
    expect(html).toContain('aria-describedby="shell-language-tooltip"');
    expect(html).toContain('id="shell-language-tooltip"');
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('data-public-color-scheme-trigger=""');
    expect(html).toContain('aria-label="المظهر الحالي: النظام. اختر وضع العرض"');
    expect(html).toContain('aria-describedby="shell-appearance-tooltip"');
    expect(html.match(/role="menuitemradio"/g)).toHaveLength(3);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).not.toContain('aria-disabled="true"');
    expect(html.indexOf("shell-header-tool--language")).toBeLessThan(
      html.indexOf("shell-header-tool--appearance")
    );
    expect(html).toContain('aria-label="العودة إلى الأعلى"');
    expect(html.match(/data-smooth-scroll-controller="balanced"/g)).toHaveLength(1);
    expect(html).toContain("الميزات");
    expect(html.match(/<nav aria-label="التنقل الرئيسي"/g)).toHaveLength(1);
    expect(html).toContain('class="shell-navigation-surface shell-drawer"');
    expect(html).toContain('class="shell-nav shell-nav--responsive"');
    expect(html).toContain('class="shell-submenu shell-submenu--megaMenu" data-columns="2"');
    expect(html).toContain('class="shell-mega-badge">مميز</span>');
    expect(html).toMatch(/class="shell-mega-featured-media"[^>]*>[\s\S]*?alt="عرض الميزات"/);
    expect(html).toMatch(/class="shell-navigation-icon"[^>]*>[\s\S]*?data-media-id="menu-image"/);
    expect(html).not.toContain("shell-nav--desktop");
    expect(html).not.toContain('class="shell-mobile-nav"');
    expect(html).toMatch(
      /class="shell-navigation-group-heading shell-mobile-group-heading[^"]*"[^>]*>[\s\S]*?<a[^>]*href="\/features"(?:(?!<\/a>)[\s\S])*?<span class="shell-nav-label">الميزات<\/span>(?:(?!<\/a>)[\s\S])*?<span aria-hidden="true" class="shell-group-indicator">/
    );
    expect(html).not.toContain('aria-controls="desktop-submenu-features"');
    expect(html).not.toContain('aria-controls="mobile-submenu-features"');
    expect(html).not.toContain('class="shell-group-heading"');
    expect(html).toContain('class="shell-nav-item shell-mobile-nav-item shell-nav-item--overview"');
    expect(html).toContain("التقارير");
    expect(html).toContain("التقارير المباشرة");
    expect(html).toContain("المنتج");
    expect(html).not.toContain("<h2>السياسات</h2>");
    expect(html).toContain("محتوى قديم مزروع");
    expect(html).toContain("رابط قديم آمن");
    expect(html).toContain('aria-label="قنوات التواصل الاجتماعي"');
    expect(html).toContain('href="https://www.linkedin.com/company/taskedin/"');
    expect(html).toContain('href="https://www.instagram.com/taskedin.app/"');
    expect(html).toContain('href="https://www.tiktok.com/@taskedin.app"');
    expect(html).toContain('href="https://www.facebook.com/taskedin.net"');
    expect(html).toContain('data-social-brand="linkedin"');
    expect(html).toContain('data-social-brand="instagram"');
    expect(html).toContain('data-social-brand="tiktok"');
    expect(html).toContain('data-social-brand="facebook"');
    expect(html).not.toContain("lucide-camera");
    expect(html).not.toContain("lucide-music-2");
    expect(html).toContain("حمّل التطبيق");
    expect(html).toContain("/brand/store-badges/get-it-on-google-play.png");
    expect(html).toContain("/brand/store-badges/download-on-the-app-store.svg");
    expect(html).toContain(`©</span> ${new Date().getFullYear()} <strong>تاسكدإن.</strong>`);
    expect(html).toContain("جميع الحقوق محفوظة.");
    expect(html).not.toContain("عنوان بلا محتوى");
    expect(html).not.toContain("رابط غير آمن");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain('href="#"');
    expect(html.match(/href="\/contact-us"/g)).toHaveLength(2);
    expect(html).toContain('data-enhanced="false"');
    expect(html).not.toContain('inert=""');
    expect(html).not.toContain("[object Object]");
  });

  it("renders header and footer chrome without guest-only controls in preview mode", () => {
    const html = renderPublicShell(
      <PublicShell bootstrap={bootstrap} language="en" page={page} preview>
        <p>Preview content</p>
      </PublicShell>
    );

    expect(html).toContain('class="shell-header"');
    expect(html).toContain('class="shell-footer"');
    expect(html).toContain('data-stellar-background="stars"');
    expect(html).toContain('data-stellar-state="static"');
    const footer = html.split('<footer class="shell-footer">')[1]?.split("</footer>")[0];
    const fallback = footer?.split("<noscript>")[1]?.split("</noscript>")[0];
    expect(fallback).toContain('data-stellar-background="stars"');
    expect(fallback).toContain('data-stellar-state="static"');
    expect(fallback).not.toContain("<canvas");
    expect(html).toContain('aria-label="Social media"');
    expect(html).toContain("Download the app");
    expect(html).toContain(`©</span> ${new Date().getFullYear()} <strong>Taskedin.</strong>`);
    expect(html).toContain("All rights reserved.");
    expect(html).toContain("Preview content");
    expect(html).toContain('class="shell-mega-badge">Featured</span>');
    expect(html).toMatch(/class="shell-mega-featured-media"[^>]*>[\s\S]*?alt="Features preview"/);
    expect(html).toMatch(/class="shell-marketing-banner__close"[^>]*\sdisabled/);
    expect(html).toMatch(
      /class="shell-navigation-group-heading shell-mobile-group-heading[^"]*"[^>]*>[\s\S]*?<a[^>]*href="\/en\/features"(?:(?!<\/a>)[\s\S])*?<span class="shell-nav-label">Features<\/span>(?:(?!<\/a>)[\s\S])*?<span aria-hidden="true" class="shell-group-indicator">/
    );
    expect(html).not.toContain('aria-controls="desktop-submenu-features"');
    expect(html).not.toContain('aria-controls="mobile-submenu-features"');
    expect(html).not.toContain('class="shell-group-heading"');
    expect(html).not.toContain("data-smooth-scroll-controller");
    expect(html).not.toContain('aria-label="Back to top"');
  });

  it("keeps promotional popup content out of server-rendered Page HTML", () => {
    const html = renderPublicShell(
      <PublicShell
        bootstrap={bootstrap}
        language="en"
        page={page}
        popups={[
          {
            id: "campaign-1",
            kind: "OFFER",
            publicRevision: 1,
            delayMs: 3000,
            content: {
              headline: "Client-only special offer",
              description: "Client-only description",
              benefits: [],
              ctaLabel: "",
              dismissLabel: "Don't show again",
              closeLabel: "Close",
              imageAlt: "Offer image"
            },
            cta: null,
            media: {
              id: "offer-media",
              url: "/offer.webp",
              mimeType: "image/webp",
              altText: "Offer image",
              variants: []
            }
          }
        ]}
      >
        <p>Server Page content</p>
      </PublicShell>
    );

    expect(html).toContain("Server Page content");
    expect(html).not.toContain("Client-only special offer");
    expect(html).not.toContain('role="dialog"');
    const source = readFileSync(new URL("./public-shell.tsx", import.meta.url), "utf8");
    expect(source).toContain("pageId={page.id}");
  });
});
