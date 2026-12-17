import { Inject, Injectable, Logger } from "@nestjs/common";
import { resolvePublicRoute } from "@taskedin/cms-page-builder-engine";
import type { Prisma } from "@taskedin/database/client";
import {
  popupCampaignConfigSchema,
  parsePersistedPopupContactLocalizedContent,
  popupCtaDestinationSchema,
  popupOfferLocalizedContentSchema,
  publicPopupCampaignSchema,
  type DefaultLanguage,
  type PopupCtaDestination,
  type PublicPopupCampaign,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";

import { PrismaService } from "../database/prisma.service.js";
import { toPublicMedia } from "./public-media.js";

const popupMediaSelect = {
  id: true,
  publicUrl: true,
  mimeType: true,
  width: true,
  height: true,
  altTextAr: true,
  altTextEn: true,
  metadata: true,
  deletedAt: true,
  category: true
} satisfies Prisma.MediaFileSelect;

const popupCandidateSelect = {
  id: true,
  publicRevision: true,
  delayMs: true,
  kind: true,
  contentAr: true,
  contentEn: true,
  config: true,
  sharedMediaId: true,
  mediaIdAr: true,
  mediaIdEn: true,
  sharedMedia: { select: popupMediaSelect },
  mediaAr: { select: popupMediaSelect },
  mediaEn: { select: popupMediaSelect }
} satisfies Prisma.PopupCampaignSelect;

type PopupCandidate = Prisma.PopupCampaignGetPayload<{ select: typeof popupCandidateSelect }>;

export interface PublicPopupRoute {
  id: string;
  parentId: string | null;
  slugAr: string;
  slugEn: string;
}

export interface PublicPopupExternalLink {
  key: string;
  url?: string | null;
  openInNewTab?: boolean | null;
}

export interface ResolvePublicPopupInput {
  pageId: string;
  language: SupportedLanguage;
  defaultLanguage: DefaultLanguage;
  routeCatalogue: readonly PublicPopupRoute[];
  externalLinks: readonly PublicPopupExternalLink[];
}

@Injectable()
export class PublicPopupService {
  private readonly logger = new Logger(PublicPopupService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolveForPage(input: ResolvePublicPopupInput): Promise<PublicPopupCampaign[]> {
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      // The campaign is optional. A stalled query must not hold up the page response.
      const candidates = await Promise.race([
        this.prisma.popupCampaign.findMany({
          where: {
            status: "ACTIVE",
            OR: [
              { targetMode: "ALL_PAGES" },
              { targetMode: "SELECTED_PAGES", targetPages: { some: { pageId: input.pageId } } }
            ]
          },
          select: {
            ...popupCandidateSelect,
            contentAr: input.language === "ar",
            contentEn: input.language === "en",
            mediaAr: input.language === "ar" ? popupCandidateSelect.mediaAr : false,
            mediaEn: input.language === "en" ? popupCandidateSelect.mediaEn : false
          },
          orderBy: [{ priority: "desc" }, { id: "asc" }]
        }),
        new Promise<null>((resolve) => {
          deadline = setTimeout(() => resolve(null), 500);
        })
      ]);
      if (!candidates) {
        this.logger.warn({ code: "popup.resolution_timeout" });
        return [];
      }

      const campaigns: PublicPopupCampaign[] = [];
      for (const candidate of candidates) {
        try {
          const prepared = prepareCandidate(candidate, input);
          const parsed = prepared && publicPopupCampaignSchema.safeParse(prepared.projection);
          if (parsed?.success) {
            campaigns.push(parsed.data);
            continue;
          }
        } catch {
          // Isolate corrupt legacy media or content without exposing it in logs.
        }
        this.logger.warn({ code: "popup.invalid_persisted_campaign", campaignId: candidate.id });
      }
      return campaigns;
    } catch {
      this.logger.error({ code: "popup.resolution_failed" });
      return [];
    } finally {
      clearTimeout(deadline);
    }
  }
}

type PublicOfferPopup = Extract<PublicPopupCampaign, { kind: "OFFER" }>;
type PublicContactPopup = Extract<PublicPopupCampaign, { kind: "CONTACT_FORM" }>;
type PreparedCandidate =
  | { kind: "OFFER"; projection: PublicOfferPopup }
  | { kind: "CONTACT_FORM"; projection: PublicContactPopup };

function prepareCandidate(
  candidate: PopupCandidate,
  input: ResolvePublicPopupInput
): PreparedCandidate | null {
  const localeMedia = input.language === "ar" ? candidate.mediaAr : candidate.mediaEn;
  const baseMedia =
    projectPublicPopupImage(localeMedia) ?? projectPublicPopupImage(candidate.sharedMedia);
  if (!baseMedia) return null;
  const rawContent = input.language === "ar" ? candidate.contentAr : candidate.contentEn;
  const publicMedia = (imageAlt: string) => ({
    id: baseMedia.id,
    url: baseMedia.url,
    mimeType: baseMedia.mimeType,
    width: baseMedia.width,
    height: baseMedia.height,
    altText: imageAlt,
    variants: baseMedia.variants
  });

  if (candidate.kind === "CONTACT_FORM") {
    const config = popupCampaignConfigSchema.safeParse(candidate.config);
    let content: ReturnType<typeof parsePersistedPopupContactLocalizedContent>;
    try {
      content = parsePersistedPopupContactLocalizedContent(rawContent, input.language);
    } catch {
      return null;
    }
    if (!config.success || config.data.destination !== null || config.data.openInNewTab) {
      return null;
    }
    return {
      kind: "CONTACT_FORM",
      projection: {
        id: candidate.id,
        kind: "CONTACT_FORM",
        publicRevision: candidate.publicRevision,
        delayMs: candidate.delayMs,
        ...(config.data.trigger && { trigger: config.data.trigger }),
        content,
        cta: null,
        media: publicMedia(content.imageAlt)
      }
    };
  }

  if (candidate.kind !== "OFFER") return null;
  const content = popupOfferLocalizedContentSchema.safeParse(rawContent);
  const config = parsePublicConfig(candidate.config);
  if (!content.success || !config) return null;

  const href = resolveDestination(config.destination, input);
  const publicContent = href ? content.data : { ...content.data, ctaLabel: "" };
  return {
    kind: "OFFER",
    projection: {
      id: candidate.id,
      kind: "OFFER",
      publicRevision: candidate.publicRevision,
      delayMs: candidate.delayMs,
      ...(config.trigger && { trigger: config.trigger }),
      content: publicContent,
      cta: href ? { href, openInNewTab: config.openInNewTab } : null,
      media: publicMedia(content.data.imageAlt)
    }
  };
}

function projectPublicPopupImage(media: PopupCandidate["sharedMedia"]) {
  if (
    !media ||
    (media.category !== "IMAGE" && media.category !== "OG_IMAGE") ||
    !isPopupImageMimeType(media.mimeType)
  ) {
    return null;
  }
  const projected = toPublicMedia(media);
  return projected ? { ...projected, mimeType: media.mimeType } : null;
}

const popupImageMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml"
] as const;

function isPopupImageMimeType(value: string): value is (typeof popupImageMimeTypes)[number] {
  return (popupImageMimeTypes as readonly string[]).includes(value);
}

function parsePublicConfig(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const safeShell = popupCampaignConfigSchema.safeParse({ ...record, destination: null });
  if (!safeShell.success) return null;
  if (record.destination === null || record.destination === undefined) {
    return safeShell.data;
  }
  const destination = popupCtaDestinationSchema.safeParse(record.destination);
  return {
    destination: destination.success ? destination.data : null,
    openInNewTab: safeShell.data.openInNewTab,
    trigger: safeShell.data.trigger
  };
}

function resolveDestination(
  destination: PopupCtaDestination | null,
  input: ResolvePublicPopupInput
): string | null {
  if (!destination) return null;
  if (destination.kind === "url") return destination.url;
  if (destination.kind === "external") {
    return (
      input.externalLinks.find((link) => link.key === destination.externalLinkKey)?.url ?? null
    );
  }

  const page = input.routeCatalogue.find((route) => route.id === destination.pageId);
  if (!page) return null;
  const routes = new Map(input.routeCatalogue.map((route) => [route.id, route]));
  const parents: PublicPopupRoute[] = [];
  const visited = new Set([page.id]);
  let parentId = page.parentId;
  while (parentId) {
    if (visited.has(parentId)) return null;
    visited.add(parentId);
    const parent = routes.get(parentId);
    if (!parent) return null;
    parents.unshift(parent);
    parentId = parent.parentId;
  }
  return resolvePublicRoute({
    defaultLanguage: input.defaultLanguage,
    targetLanguage: input.language,
    page,
    parents
  }).path;
}
