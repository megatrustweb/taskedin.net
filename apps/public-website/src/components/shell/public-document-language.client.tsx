"use client";

import { useEffect } from "react";

import { languageDirection } from "../../lib/i18n";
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

export function PublicDocumentLanguage({ language }: Readonly<{ language: SupportedLanguage }>) {
  useEffect(() => {
    syncPublicDocumentLanguage(document.documentElement, language);
  }, [language]);

  return null;
}
