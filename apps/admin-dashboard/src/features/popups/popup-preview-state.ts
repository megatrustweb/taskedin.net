import {
  publicPopupCampaignSchema,
  type PopupCtaDestination,
  type PublicPopupCampaign,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";

import type { ExternalLink, MediaFile } from "../../lib/types";
import { popupFormToWriteInput, type PopupFormState } from "./popup-editor-state";

interface PopupPreviewPage {
  id: string;
  parentId?: string | null;
  purpose?: string;
  slugAr: string;
  slugEn: string;
  status: string;
}

interface PopupPreviewInput {
  campaignId: string;
  defaultLanguage: SupportedLanguage;
  externalLinks: readonly Pick<ExternalLink, "key" | "openInNewTab" | "status" | "url">[];
  form: PopupFormState;
  language: SupportedLanguage;
  media: readonly MediaFile[];
  pages: readonly PopupPreviewPage[];
  publicRevision: number;
}

export function popupFormToPreview(input: PopupPreviewInput): PublicPopupCampaign {
  // A newly added row has two empty labels. Do not let an unfinished translation
  // unmount the live iframe. Placeholders exist only in this preview projection.
  const write = popupFormToWriteInput({
    ...input.form,
    benefits: input.form.benefits.map((benefit, index) => ({
      ...benefit,
      en: benefit.en.trim() || "Benefit " + (index + 1),
      ar: benefit.ar.trim() || "ميزة " + (index + 1)
    }))
  });
  const content = input.language === "ar" ? write.contentAr : write.contentEn;
  const mediaId =
    input.language === "ar"
      ? (write.mediaIdAr ?? write.sharedMediaId)
      : (write.mediaIdEn ?? write.sharedMediaId);
  const media = input.media.find((candidate) => candidate.id === mediaId);
  if (
    !media ||
    media.fileType !== "IMAGE" ||
    !["IMAGE", "OG_IMAGE"].includes(media.category) ||
    !media.publicUrl ||
    !media.mimeType.startsWith("image/")
  ) {
    throw new Error("popups.preview.errors.image");
  }

  const dimensions =
    media.width && media.height ? { height: media.height, width: media.width } : {};
  const publicMedia = {
    id: media.id,
    url: media.publicUrl,
    mimeType: media.mimeType,
    ...dimensions,
    altText: content.imageAlt
  };

  if (write.kind === "CONTACT_FORM") {
    return publicPopupCampaignSchema.parse({
      id: input.campaignId,
      kind: "CONTACT_FORM",
      publicRevision: input.publicRevision,
      delayMs: write.delayMs,
      ...(write.config.trigger ? { trigger: write.config.trigger } : {}),
      content,
      cta: null,
      media: publicMedia
    });
  }

  const benefits = (input.language === "ar" ? write.contentAr : write.contentEn).benefits;
  const ids = new Set(benefits.map((row) => row.iconMediaId).filter(Boolean));
  const benefitImages = input.media
    .filter(
      (item) =>
        ids.has(item.id) &&
        item.fileType === "IMAGE" &&
        ["IMAGE", "OG_IMAGE"].includes(item.category) &&
        item.publicUrl &&
        item.mimeType.startsWith("image/")
    )
    .map(({ id, publicUrl }) => ({ id, url: publicUrl }));
  const href = resolveDestination(write.config.destination, input);
  if (write.config.destination && !href) {
    throw new Error("popups.preview.errors.destination");
  }

  return publicPopupCampaignSchema.parse({
    id: input.campaignId,
    kind: "OFFER",
    ...(benefitImages.length ? { benefitImages } : {}),
    publicRevision: input.publicRevision,
    delayMs: write.delayMs,
    ...(write.config.trigger ? { trigger: write.config.trigger } : {}),
    content,
    cta: href ? { href, openInNewTab: write.config.openInNewTab } : null,
    media: publicMedia
  });
}

function resolveDestination(
  destination: PopupCtaDestination | null,
  input: PopupPreviewInput
): string | null {
  if (!destination) return null;
  if (destination.kind === "url") return destination.url;
  if (destination.kind === "external") {
    const link = input.externalLinks.find(
      (candidate) => candidate.key === destination.externalLinkKey && candidate.status === "ACTIVE"
    );
    return link?.url ?? null;
  }
  return pageHref(destination.pageId, input);
}

function pageHref(pageId: string, input: PopupPreviewInput): string | null {
  const pages = new Map(input.pages.map((page) => [page.id, page]));
  let page = pages.get(pageId);
  if (!page) return null;
  const segments: string[] = [];
  const visited = new Set<string>();
  while (page) {
    if (visited.has(page.id) || page.status !== "PUBLISHED" || page.purpose === "NOT_FOUND") {
      return null;
    }
    visited.add(page.id);
    const slug = input.language === "ar" ? page.slugAr : page.slugEn;
    const fallback = page.slugEn || page.slugAr;
    if (!slug && !fallback) return null;
    segments.unshift(slug || fallback);
    const parentId = page.parentId;
    if (!parentId) break;
    page = pages.get(parentId);
    if (!page) return null;
  }
  const path = [
    ...(input.language === input.defaultLanguage ? [] : [input.language]),
    ...segments
  ].filter((segment) => segment !== "home");
  return path.length ? `/${path.join("/")}` : "/";
}
