import type { Prisma } from "@taskedin/database/client";
import {
  popupCampaignWriteSchema,
  publicCtaRouteSchema,
  publicCanonicalUrlSchema,
  type PopupCampaignWrite
} from "@taskedin/shared-types-validation";

export interface PopupReadinessIssue {
  path: string;
  code: string;
  message: string;
}

export interface PopupReadinessResult {
  ready: boolean;
  issues: PopupReadinessIssue[];
}

interface ReadinessMedia {
  id: string;
  category: string;
  mimeType: string;
  publicUrl: string | null;
  deletedAt: Date | null;
}

interface ReadinessPage {
  id: string;
  parentId: string | null;
  purpose: string;
  slugAr: string;
  slugEn: string;
  status: string;
}

interface ReadinessExternalLink {
  key: string;
  status: string;
  url: string | null;
}

export interface PopupReadinessResources {
  media: ReadonlyMap<string, ReadinessMedia>;
  pages: ReadonlyMap<string, ReadinessPage>;
  externalLinks: ReadonlyMap<string, ReadinessExternalLink>;
}

export async function loadPopupReadinessResources(
  client: Pick<Prisma.TransactionClient, "mediaFile" | "page" | "externalLink">,
  campaign: PopupCampaignWrite
): Promise<PopupReadinessResources> {
  const icons =
    campaign.kind === "OFFER"
      ? [...campaign.contentAr.benefits, ...campaign.contentEn.benefits].map(
          (row) => row.iconMediaId
        )
      : [];
  const mediaIds = [
    campaign.sharedMediaId,
    campaign.mediaIdAr,
    campaign.mediaIdEn,
    ...new Set(icons)
  ].filter((id): id is string => Boolean(id));
  const [media, pages, links] = await Promise.all([
    client.mediaFile.findMany({
      where: { id: { in: mediaIds } },
      select: { id: true, category: true, mimeType: true, publicUrl: true, deletedAt: true }
    }),
    client.page.findMany({
      select: {
        id: true,
        parentId: true,
        purpose: true,
        slugAr: true,
        slugEn: true,
        status: true
      }
    }),
    client.externalLink.findMany({ select: { key: true, status: true, url: true } })
  ]);
  return {
    media: new Map(media.map((item) => [item.id, item])),
    pages: new Map(pages.map((item) => [item.id, item])),
    externalLinks: new Map(links.map((item) => [item.key, item]))
  };
}

export function evaluatePopupReadiness(
  candidate: PopupCampaignWrite,
  resources: PopupReadinessResources
): PopupReadinessResult {
  const parsed = popupCampaignWriteSchema.safeParse(candidate);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      code: "INVALID_CAMPAIGN_FIELD",
      message: issue.message
    }));
    return { ready: false, issues };
  }

  const campaign = parsed.data;
  const issues: PopupReadinessIssue[] = [];

  if (campaign.targetMode === "SELECTED_PAGES") {
    if (campaign.targetPageIds.length === 0) {
      add(issues, "targetPageIds", "TARGET_PAGES_REQUIRED", "Select at least one target Page.");
    }
    campaign.targetPageIds.forEach((id, index) => {
      if (!resources.pages.has(id)) {
        add(
          issues,
          `targetPageIds.${index}`,
          "TARGET_PAGE_NOT_FOUND",
          "The selected target Page no longer exists."
        );
      }
    });
  }

  validateLocaleMedia(campaign.mediaIdAr ?? campaign.sharedMediaId, "mediaIdAr", resources, issues);
  validateLocaleMedia(campaign.mediaIdEn ?? campaign.sharedMediaId, "mediaIdEn", resources, issues);
  for (const [field, id] of [
    ["sharedMediaId", campaign.sharedMediaId],
    ["mediaIdAr", campaign.mediaIdAr],
    ["mediaIdEn", campaign.mediaIdEn]
  ] as const) {
    if (id && !isPublicImage(resources.media.get(id))) {
      add(issues, field, "POPUP_IMAGE_INVALID", "Choose a non-deleted public image.");
    }
  }

  if (campaign.kind === "OFFER") {
    for (const locale of ["contentAr", "contentEn"] as const) {
      campaign[locale].benefits.forEach(({ iconMediaId }, index) => {
        if (iconMediaId && !isPublicImage(resources.media.get(iconMediaId)))
          add(
            issues,
            locale + ".benefits." + index + ".iconMediaId",
            "POPUP_IMAGE_INVALID",
            "Choose a non-deleted public image."
          );
      });
    }
  }
  const destination = campaign.kind === "OFFER" ? campaign.config.destination : null;
  if (destination?.kind === "page") {
    const page = resources.pages.get(destination.pageId);
    if (!page || !isPublishedReachable(page, resources.pages)) {
      add(
        issues,
        "config.destination.pageId",
        "CTA_PAGE_NOT_REACHABLE",
        "Choose a reachable published Page."
      );
    }
  } else if (destination?.kind === "external") {
    const link = resources.externalLinks.get(destination.externalLinkKey);
    if (
      !link ||
      link.status !== "ACTIVE" ||
      !link.url ||
      !publicCanonicalUrlSchema.safeParse(link.url).success
    ) {
      add(
        issues,
        "config.destination.externalLinkKey",
        "CTA_EXTERNAL_LINK_INACTIVE",
        "Choose an active External Link with a safe URL."
      );
    }
  }

  return { ready: issues.length === 0, issues };
}

function validateLocaleMedia(
  id: string | null,
  field: "mediaIdAr" | "mediaIdEn",
  resources: PopupReadinessResources,
  issues: PopupReadinessIssue[]
) {
  if (!id) {
    add(issues, field, "POPUP_IMAGE_REQUIRED", "A popup image must resolve for this locale.");
  } else if (!isPublicImage(resources.media.get(id))) {
    add(issues, field, "POPUP_IMAGE_INVALID", "Choose a non-deleted public image.");
  }
}

function isPublicImage(media: ReadinessMedia | undefined): boolean {
  return Boolean(
    media &&
    media.deletedAt === null &&
    (media.category === "IMAGE" || media.category === "OG_IMAGE") &&
    media.mimeType.startsWith("image/") &&
    publicCanonicalUrlSchema.safeParse(media.publicUrl).success
  );
}

function isPublishedReachable(
  page: ReadinessPage,
  pages: ReadonlyMap<string, ReadinessPage>
): boolean {
  const visited = new Set<string>();
  let current: ReadinessPage | undefined = page;
  while (current) {
    if (
      visited.has(current.id) ||
      current.status !== "PUBLISHED" ||
      current.purpose === "NOT_FOUND" ||
      !publicCtaRouteSchema.safeParse({
        id: current.id,
        parentId: current.parentId,
        slugAr: current.slugAr,
        slugEn: current.slugEn
      }).success
    ) {
      return false;
    }
    visited.add(current.id);
    if (!current.parentId) return true;
    current = pages.get(current.parentId);
  }
  return false;
}

function add(issues: PopupReadinessIssue[], path: string, code: string, message: string) {
  if (!issues.some((issue) => issue.path === path && issue.code === code)) {
    issues.push({ path, code, message });
  }
}
