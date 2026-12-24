import { defaultPublicTheme } from "@taskedin/shared-types-validation";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { CSSProperties } from "react";
import { PublicPageLoaderGuard } from "../components/feedback/public-page-loader-guard.client";
import { PublicPageLoaderPreferenceProvider } from "../components/feedback/public-page-loader-preference";
import { MotionBootstrap } from "../components/interaction/motion-bootstrap";
import { PublicColorSchemeProvider } from "../components/shell/public-color-scheme-provider.client";
import { readPublicColorScheme } from "../components/shell/public-color-scheme-server";
import { languageDirection, normalizeSupportedLanguage } from "../lib/i18n";
import { publicThemeStyle } from "../lib/public-theme";
import { rootMetadata, rootViewport } from "../lib/site-metadata";
import { ArabicHomeFont } from "./arabic-home-font";
import { publicFontVariables } from "./fonts";
import { homeFontHints } from "./home-font-hints.server";
import "./globals.css";

export const metadata: Metadata = rootMetadata;
export const viewport: Viewport = rootViewport;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [headerList, colorSchemePreference] = await Promise.all([
    headers(),
    readPublicColorScheme()
  ]);
  const language = normalizeSupportedLanguage(headerList.get("x-taskedin-language"));
  const nonce = headerList.get("x-nonce") ?? undefined;
  const path = headerList.get("x-taskedin-original-path");
  const hints = await homeFontHints(language, path);

  return (
    <html
      className={publicFontVariables}
      data-public-color-scheme={colorSchemePreference}
      data-motion-bootstrap="pending"
      data-motion-preference="system"
      data-motion-profile={defaultPublicTheme.motion.profile}
      dir={languageDirection(language)}
      lang={language}
      style={publicThemeStyle(defaultPublicTheme, language) as CSSProperties}
      suppressHydrationWarning
    >
      <head>
        {hints.map(({ href, fetchPriority }) => (
          <link
            key={href}
            rel="preload"
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
            fetchPriority={fetchPriority}
            href={href}
          />
        ))}
        <MotionBootstrap nonce={nonce} />
        {!hints.some((hint) => hint.fetchPriority === "high") && (
          <ArabicHomeFont language={language} nonce={nonce} path={path} />
        )}
      </head>
      <body>
        <PublicColorSchemeProvider initialPreference={colorSchemePreference}>
          <PublicPageLoaderPreferenceProvider>
            {/* The CMS owns progress and retry feedback for its embedded previews. */}
            {path !== "/admin-preview" && <PublicPageLoaderGuard />}
            {children}
          </PublicPageLoaderPreferenceProvider>
        </PublicColorSchemeProvider>
      </body>
    </html>
  );
}
