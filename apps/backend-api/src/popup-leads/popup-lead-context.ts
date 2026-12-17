import { BadRequestException } from "@nestjs/common";
import { resolvePublicRoute } from "@taskedin/cms-page-builder-engine";
import type { Prisma } from "@taskedin/database/client";
import type { PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";

import { isRouteReachablePage } from "../public/public-route-reachability.js";

const campaignSelect = {
  id: true,
  nameAr: true,
  nameEn: true,
  kind: true,
  status: true,
  targetMode: true,
  publicRevision: true,
  targetPages: { select: { pageId: true } }
} satisfies Prisma.PopupCampaignSelect;

const routePageSelect = {
  id: true,
  parentId: true,
  slugAr: true,
  slugEn: true
} satisfies Prisma.PageSelect;

type CampaignRow = Prisma.PopupCampaignGetPayload<{ select: typeof campaignSelect }>;
type RoutePage = Prisma.PageGetPayload<{ select: typeof routePageSelect }>;

export type PopupLeadContextClient = Pick<
  Prisma.TransactionClient,
  "popupCampaign" | "page" | "siteSettings"
>;

export interface PopupLeadContextInput {
  popupCampaignId: PopupLeadSubmissionInput["popupCampaignId"];
  campaignPublicRevision: PopupLeadSubmissionInput["campaignPublicRevision"];
  pageId: PopupLeadSubmissionInput["pageId"];
  language: PopupLeadSubmissionInput["language"];
}

export interface ResolvedPopupLeadContext {
  popupCampaignId: string;
  pageId: string;
  campaignNameAr: string;
  campaignNameEn: string;
  campaignPublicRevision: number;
  pagePath: string;
  language: "AR" | "EN";
}

export async function resolvePopupLeadContext(
  client: PopupLeadContextClient,
  input: PopupLeadContextInput
): Promise<ResolvedPopupLeadContext> {
  const campaign = await client.popupCampaign.findUnique({
    where: { id: input.popupCampaignId },
    select: campaignSelect
  });
  assertAvailableCampaign(campaign, input);

  if (
    campaign.targetMode === "SELECTED_PAGES" &&
    !campaign.targetPages.some((target) => target.pageId === input.pageId)
  ) {
    throw unavailable();
  }

  const [settings, pages] = await Promise.all([
    client.siteSettings.findUnique({
      where: { singletonKey: "site" },
      select: { defaultLanguage: true }
    }),
    client.page.findMany({
      where: { purpose: { not: "NOT_FOUND" }, status: "PUBLISHED" },
      select: routePageSelect
    })
  ]);
  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const page = pagesById.get(input.pageId);
  if (!page || !isRouteReachablePage(page, pagesById)) throw unavailable();

  const defaultLanguage = settings?.defaultLanguage === "EN" ? "en" : "ar";
  return {
    popupCampaignId: campaign.id,
    pageId: page.id,
    campaignNameAr: campaign.nameAr,
    campaignNameEn: campaign.nameEn,
    campaignPublicRevision: campaign.publicRevision,
    pagePath: resolvePublicRoute({
      defaultLanguage,
      targetLanguage: input.language,
      page,
      parents: routeParents(page, pagesById)
    }).path,
    language: input.language === "ar" ? "AR" : "EN"
  };
}

function assertAvailableCampaign(
  campaign: CampaignRow | null,
  input: PopupLeadContextInput
): asserts campaign is CampaignRow {
  if (
    !campaign ||
    campaign.status !== "ACTIVE" ||
    campaign.kind !== "CONTACT_FORM" ||
    campaign.publicRevision !== input.campaignPublicRevision
  ) {
    throw unavailable();
  }
}

function routeParents(page: RoutePage, pagesById: ReadonlyMap<string, RoutePage>): RoutePage[] {
  const parents: RoutePage[] = [];
  let parentId = page.parentId;
  while (parentId) {
    const parent = pagesById.get(parentId);
    if (!parent) throw unavailable();
    parents.unshift(parent);
    parentId = parent.parentId;
  }
  return parents;
}

function unavailable(): BadRequestException {
  return new BadRequestException({
    code: "POPUP_LEAD_UNAVAILABLE",
    message: "This popup is no longer available. Reload the page and try again."
  });
}
