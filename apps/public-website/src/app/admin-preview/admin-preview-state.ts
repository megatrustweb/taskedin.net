import {
  CUSTOM_CODE_RENDERER_KEY,
  maintenanceBlockSchema,
  type MaintenanceBlockConfig,
  publicFeatureCategorySchema,
  type PublicFeatureCategory,
  publicMediaSchema,
  publicPopupCampaignSchema,
  type PublicMedia,
  type PublicPopupCampaign
} from "@taskedin/shared-types-validation";
import { z } from "zod";

import type { PublicPage, SupportedLanguage } from "../../lib/types";
import { isCustomCodePreviewRuntime } from "./admin-custom-code-preview";

const previewFacet = z.object({
  nameAr: z.string(),
  nameEn: z.string(),
  slugAr: z.string(),
  slugEn: z.string()
});
const previewArticle = z.object({
  pageId: z.string(),
  excerptAr: z.string().nullish(),
  excerptEn: z.string().nullish(),
  authorNameAr: z.string().nullish(),
  authorNameEn: z.string().nullish(),
  readingTimeMinutesAr: z.number().nullish(),
  readingTimeMinutesEn: z.number().nullish(),
  publishedAt: z.string().nullish(),
  coverMediaId: z.string().nullish(),
  category: previewFacet.nullish(),
  tags: z.array(z.object({ tag: previewFacet })).optional(),
  page: z.never().optional()
});

interface PreviewStateBase {
  adminLocale: SupportedLanguage;
  colorScheme: PreviewColorScheme;
  language: SupportedLanguage;
  media: PublicMedia[];
  viewportHeight: number;
}

interface PagePreviewState extends PreviewStateBase {
  featureCategories?: PublicFeatureCategory[];
  mode: "composition" | "thumbnail";
  page: PublicPage;
  selectedWidgetId?: string;
  capabilities?: {
    add: boolean;
    delete: boolean;
    duplicate: boolean;
    reorder: boolean;
    visibility: boolean;
  };
}

interface PopupPreviewState extends PreviewStateBase {
  mode: "popup";
  popup: PublicPopupCampaign;
}

import { shellSchema, type ShellDraft } from "./shell-projection";
export type PreviewState =
  | PagePreviewState
  | PopupPreviewState
  | (PreviewStateBase & { mode: "maintenance"; maintenance: MaintenanceBlockConfig })
  | (PreviewStateBase & { mode: "shell"; shell: ShellDraft });
export type PreviewColorScheme = "light" | "dark" | "system";

export function captureSubmit(
  event: { preventDefault(): void; stopPropagation(): void },
  mode?: PreviewState["mode"]
) {
  event.preventDefault();
  // Popup forms have an interactive simulation. Page previews only select and arrange sections.
  if (mode !== "popup") event.stopPropagation();
}

export function isPreviewState(value: unknown): value is PreviewState {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const commonIsValid =
    (record.adminLocale === "ar" || record.adminLocale === "en") &&
    (record.colorScheme === "light" ||
      record.colorScheme === "dark" ||
      record.colorScheme === "system") &&
    (record.language === "ar" || record.language === "en") &&
    typeof record.viewportHeight === "number" &&
    Number.isSafeInteger(record.viewportHeight) &&
    record.viewportHeight >=
      (record.mode === "composition" || record.mode === "maintenance" ? 240 : 560) &&
    record.viewportHeight <=
      (record.mode === "composition" || record.mode === "maintenance" ? 3840 : 1200) &&
    publicMediaSchema.array().safeParse(record.media).success;
  if (!commonIsValid) return false;
  if (record.mode === "maintenance")
    return maintenanceBlockSchema.safeParse(record.maintenance).success;
  if (record.mode === "shell") return shellSchema.safeParse(record.shell).success;
  if (record.mode === "popup") return publicPopupCampaignSchema.safeParse(record.popup).success;
  const page = record.page as Record<string, unknown> | undefined;
  const pageModeIsValid =
    (record.mode === "composition" || record.mode === "thumbnail") &&
    Boolean(page) &&
    typeof page?.id === "string" &&
    Array.isArray(page?.widgets);
  if (!pageModeIsValid) return false;
  if (
    record.featureCategories !== undefined &&
    !publicFeatureCategorySchema.array().safeParse(record.featureCategories).success
  )
    return false;
  if (page?.blogPost != null) {
    const metadata = previewArticle.safeParse(page.blogPost);
    if (page.purpose !== "BLOG_POST" || !metadata.success || metadata.data.pageId !== page.id)
      return false;
  }
  return (page?.widgets as unknown[]).every((widget) => {
    if (!widget || typeof widget !== "object") return false;
    const candidate = widget as Record<string, unknown>;
    if (!("customCodePreview" in candidate)) return true;
    const definition = candidate.widgetDefinition as Record<string, unknown> | undefined;
    return (
      record.mode === "composition" &&
      definition?.key === CUSTOM_CODE_RENDERER_KEY &&
      isCustomCodePreviewRuntime(candidate.customCodePreview)
    );
  });
}
