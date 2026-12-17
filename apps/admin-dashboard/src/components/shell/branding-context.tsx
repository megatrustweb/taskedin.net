"use client";

import { createContext, useContext } from "react";
import type { BrandingSettings, MediaFile } from "../../lib/types";

type PreviewBranding = Pick<
  BrandingSettings,
  "brandNameAr" | "brandNameEn" | "brandShortDescriptionAr" | "brandShortDescriptionEn"
> & { defaultSeoDescription?: string | null };

export const PageMediaContext = createContext<readonly MediaFile[]>([]);
const BrandingContext = createContext<PreviewBranding | null>(null);

export const BrandingProvider = BrandingContext.Provider;
export function useBranding() {
  return useContext(BrandingContext);
}
