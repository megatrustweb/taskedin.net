"use client";

import { getBlockMetadata, normalizedSiteAddress } from "@taskedin/shared-types-validation";
import { createContext, useContext, type ReactNode } from "react";
import type { EditorLanguage } from "./types";

const PreviewOrigin = createContext<string | null | undefined>(undefined);

export function useTrustedPreviewOrigin() {
  return useContext(PreviewOrigin) ?? undefined;
}

export function PreviewOriginProvider({
  children,
  origin
}: Readonly<{ children: ReactNode; origin?: string }>) {
  return <PreviewOrigin.Provider value={origin ?? null}>{children}</PreviewOrigin.Provider>;
}

// The trusted renderer and the editable canonical website URL can differ.
export function usePreviewUrl(
  baseUrl: string,
  adminLocale?: EditorLanguage,
  revision = 0,
  blockKey?: string
) {
  const trusted = useContext(PreviewOrigin);
  // A missing server setting must never direct unpublished data to the editable site address.
  const origin = normalizedSiteAddress(trusted === undefined ? baseUrl : trusted, "siteUrl");
  if (!origin) return "about:blank";
  const url = new URL("/admin-preview", origin);
  if (adminLocale) url.searchParams.set("adminLocale", adminLocale);
  if (revision > 0) url.searchParams.set("collectionRevision", String(revision));
  // Only registered identities belong in the URL. Drafts and media stay in the preview bridge.
  if (blockKey && getBlockMetadata(blockKey)) url.searchParams.set("block", blockKey);
  return url.toString();
}
