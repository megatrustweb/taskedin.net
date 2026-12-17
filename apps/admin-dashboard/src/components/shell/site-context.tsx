"use client";

import { createContext, useContext } from "react";
import { publicSiteOrigin } from "@taskedin/shared-types-validation";
import { useTrustedPreviewOrigin } from "../../features/page-builder/composition-editor/preview-origin";
import type { SiteSettings } from "../../lib/types";

type SiteContext = {
  siteUrl: string | null;
  saved: (site: SiteSettings) => void;
};

const PublishedSite = createContext<SiteContext | null>(null);
export const PublishedSiteProvider = PublishedSite.Provider;

// This context supplies navigation and search links only. Iframes follow the server's preview policy.
export function usePublishedSiteUrl(preferred?: string | null) {
  const saved = useContext(PublishedSite)?.siteUrl;
  const configured = useTrustedPreviewOrigin();
  return publicSiteOrigin(preferred ?? saved, configured) ?? "";
}

export function useSiteSaved() {
  return useContext(PublishedSite)?.saved;
}
