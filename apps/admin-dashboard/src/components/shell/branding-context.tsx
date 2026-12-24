"use client";

import { createContext, useContext } from "react";
import type { BrandingSettings, MediaFile } from "../../lib/types";

type PreviewBranding = Pick<
  BrandingSettings,
  | "brandNameAr"
  | "brandNameEn"
  | "brandShortDescriptionAr"
  | "brandShortDescriptionEn"
  | "themeConfig"
> & { defaultSeoDescription?: string | null };

export const PageMediaContext = createContext<readonly MediaFile[]>([]);
const BrandingContext = createContext<PreviewBranding | null>(null);

export const BrandingProvider = BrandingContext.Provider;
const BrandingSavedContext = createContext<((branding: BrandingSettings) => void) | null>(null);
export const BrandingSavedProvider = BrandingSavedContext.Provider;
export function useBrandingSaved() {
  return useContext(BrandingSavedContext);
}
export function useBranding() {
  return useContext(BrandingContext);
}
