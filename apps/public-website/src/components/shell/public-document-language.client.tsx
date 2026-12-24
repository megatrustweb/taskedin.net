"use client";

import { useEffect } from "react";

import { languageDirection } from "../../lib/i18n";
import { DOWNLOAD_LANGUAGE_COOKIE } from "../../lib/download-language";
import type { SupportedLanguage } from "../../lib/types";

type DocumentLanguageRoot = {
  dir: string;
  lang: string;
};

export function syncPublicDocumentLanguage(
  root: DocumentLanguageRoot,
  language: SupportedLanguage
) {
  const direction = languageDirection(language);
  if (root.lang !== language) root.lang = language;
  if (root.dir !== direction) root.dir = direction;
}

export function PublicDocumentLanguage({
  language,
  rememberForDownloads = false
}: Readonly<{ language: SupportedLanguage; rememberForDownloads?: boolean }>) {
  useEffect(() => {
    syncPublicDocumentLanguage(document.documentElement, language);
    if (rememberForDownloads) {
      // A session-only preference. Never send this cookie with regular page, media or API requests.
      try {
        document.cookie = `${DOWNLOAD_LANGUAGE_COOKIE}=${language}; Path=/app-download; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      } catch {
        // Storage can be disabled. Direct visits still use Accept-Language.
      }
    }
  }, [language, rememberForDownloads]);

  return null;
}
