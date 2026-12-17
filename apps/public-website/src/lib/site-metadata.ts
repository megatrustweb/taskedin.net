import type { Metadata, Viewport } from "next";
import { publicSiteOrigin } from "@taskedin/shared-types-validation";
import {
  TASKEDIN_NAME_EN,
  TASKEDIN_SITE_NAME,
  TASKEDIN_TITLE_TEMPLATE
} from "@taskedin/shared-types-validation/public-site-identity";

export {
  TASKEDIN_NAME_AR,
  TASKEDIN_NAME_EN,
  TASKEDIN_SITE_NAME,
  taskedinBrandNames,
  taskedinSiteName
} from "@taskedin/shared-types-validation/public-site-identity";
export const TASKEDIN_FAVICON_PATH = "/brand/taskedin-favicon.png";
export const TASKEDIN_FAVICON_SIZE = "100x96";
export const TASKEDIN_THEME_COLOR = "#71509c";
export const TASKEDIN_LIGHT_BROWSER_COLOR = "#f8fafc";
export const TASKEDIN_DARK_BROWSER_COLOR = "#121017";
export const TASKEDIN_SITE_DESCRIPTION =
  "تاسكدين منصة عربية ذكية لإدارة الأعمال، متاحة عبر الجوال والويب. Taskedin is a smart Arabic business management platform, accessible through mobile and web.";

/** A deployment missing both settings must not publish workstation links. */
export function configuredPublicOrigin(saved?: string | null) {
  const environment = process.env.APP_ENV;
  const configured = publicSiteOrigin(saved, process.env.PUBLIC_SITE_URL, environment);
  if (configured) return configured;
  if (environment === "staging" || environment === "production") return null;
  return "http://localhost:3000";
}

const rootOrigin = configuredPublicOrigin();

export const rootMetadata: Metadata = {
  metadataBase: rootOrigin ? new URL(rootOrigin) : null,
  applicationName: TASKEDIN_SITE_NAME,
  title: {
    default: TASKEDIN_SITE_NAME,
    template: TASKEDIN_TITLE_TEMPLATE
  },
  description: TASKEDIN_SITE_DESCRIPTION,
  creator: TASKEDIN_NAME_EN,
  publisher: TASKEDIN_NAME_EN,
  referrer: "origin-when-cross-origin",
  formatDetection: {
    address: false,
    email: false,
    telephone: false
  },
  icons: {
    icon: [
      {
        type: "image/png",
        sizes: TASKEDIN_FAVICON_SIZE,
        url: TASKEDIN_FAVICON_PATH
      }
    ],
    shortcut: [TASKEDIN_FAVICON_PATH],
    apple: [
      {
        type: "image/png",
        sizes: TASKEDIN_FAVICON_SIZE,
        url: TASKEDIN_FAVICON_PATH
      }
    ]
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: TASKEDIN_SITE_NAME
  },
  openGraph: {
    type: "website",
    title: TASKEDIN_SITE_NAME,
    description: TASKEDIN_SITE_DESCRIPTION,
    siteName: TASKEDIN_SITE_NAME
  },
  twitter: {
    card: "summary",
    title: TASKEDIN_SITE_NAME,
    description: TASKEDIN_SITE_DESCRIPTION
  }
};

export const rootViewport: Viewport = {
  colorScheme: "light dark",
  initialScale: 1,
  themeColor: [
    { color: TASKEDIN_LIGHT_BROWSER_COLOR, media: "(prefers-color-scheme: light)" },
    { color: TASKEDIN_DARK_BROWSER_COLOR, media: "(prefers-color-scheme: dark)" }
  ],
  width: "device-width"
};
