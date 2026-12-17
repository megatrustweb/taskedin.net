import type {
  PopupCampaignKind,
  PopupCampaignWrite,
  PopupLeadFormLabels
} from "@taskedin/shared-types-validation";
import type { APIRequestContext } from "@playwright/test";

import { buildPopupFixtureInput } from "./popup-campaign-content";

const apiBaseUrl = `http://localhost:${Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100)}/api/v1`;

interface CmsPageOption {
  id: string;
  parentId?: string | null;
  purpose: string;
  slugAr: string;
  slugEn: string;
  status: string;
  titleAr: string;
  titleEn: string;
}

interface MediaOption {
  id: string;
  category: string;
  fileType: string;
  mimeType: string;
  publicUrl?: string | null;
}

export type PopupCampaignRecord = PopupCampaignWrite & {
  activatedAt: string | null;
  id: string;
  publicRevision: number;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT";
  version: number;
};

export interface PopupCampaignFixture {
  campaign: PopupCampaignRecord;
  cleanup: () => Promise<void>;
  ctaPath: Record<"ar" | "en", string>;
  headline: Record<"ar" | "en", string>;
  refresh: () => Promise<PopupCampaignRecord>;
  resetDismissal: () => Promise<PopupCampaignRecord>;
  targetPage: CmsPageOption;
  targetPages: CmsPageOption[];
  targetPath: Record<"ar" | "en", string>;
  update: (changes: Partial<PopupCampaignWrite>) => Promise<PopupCampaignRecord>;
}

interface PopupFixtureOptions {
  activate?: boolean;
  leadLabels?: { ar: PopupLeadFormLabels; en: PopupLeadFormLabels };
  delayMs?: number;
  kind?: PopupCampaignKind;
  label: string;
  priority?: number;
  targetMode?: "ALL_PAGES" | "SELECTED_PAGES";
  targetPageIds?: string[];
  targetPurpose: string;
}

export async function createPopupCampaignFixture(
  request: APIRequestContext,
  options: PopupFixtureOptions
): Promise<PopupCampaignFixture> {
  await authenticatePopupApi(request);
  const [pages, media, settings] = await Promise.all([
    popupApi<CmsPageOption[]>(request, "GET", "/cms/pages/options"),
    popupApi<MediaOption[]>(request, "GET", "/media/options"),
    popupApi<{ defaultLanguage: "AR" | "EN" }>(request, "GET", "/settings/site")
  ]);
  const targetPages = options.targetPageIds?.length
    ? pages.filter(
        (page) => options.targetPageIds?.includes(page.id) && page.status === "PUBLISHED"
      )
    : pages.filter(
        (page) =>
          page.purpose === options.targetPurpose && page.status === "PUBLISHED" && !page.parentId
      );
  const targetPage = targetPages[0];
  const ctaPage = pages.find(
    (page) => page.id !== targetPage?.id && page.status === "PUBLISHED" && !page.parentId
  );
  const popupMedia = media.find(
    (item) =>
      item.fileType === "IMAGE" &&
      ["IMAGE", "OG_IMAGE"].includes(item.category) &&
      item.mimeType.startsWith("image/") &&
      Boolean(item.publicUrl)
  );
  if (!targetPage || !ctaPage || !popupMedia) {
    throw new Error(
      `Popup E2E prerequisite missing for ${options.label}: seed the requested published Page(s), another CTA Page, and one public IMAGE/OG_IMAGE media item.`
    );
  }
  if (options.targetPageIds && targetPages.length !== options.targetPageIds.length) {
    throw new Error(
      `Popup E2E target Page IDs must all resolve to published Pages: ${options.label}.`
    );
  }

  await deleteStaleCampaigns(request, options.label);
  const marker = `${options.label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const targetMode = options.targetMode ?? "SELECTED_PAGES";
  const input = buildPopupFixtureInput(
    options,
    marker,
    targetMode,
    targetPages.map(({ id }) => id),
    ctaPage.id,
    popupMedia.id
  );
  let campaign = await popupApi<PopupCampaignRecord>(request, "POST", "/cms/popups", input);
  if (options.activate !== false) {
    try {
      campaign = await popupApi<PopupCampaignRecord>(
        request,
        "POST",
        `/cms/popups/${campaign.id}/activate`,
        { expectedVersion: campaign.version }
      );
    } catch (error) {
      await deletePopupRecord(request, campaign.id);
      throw error;
    }
  }

  const defaultLanguage = settings.defaultLanguage.toLowerCase() as "ar" | "en";
  const fixture: PopupCampaignFixture = {
    campaign,
    ctaPath: localizedPaths(ctaPage, defaultLanguage),
    headline: { ar: input.contentAr.headline, en: input.contentEn.headline },
    targetPage,
    targetPages,
    targetPath: localizedPaths(targetPage, defaultLanguage),
    update: async (changes) => {
      const current = await getCampaign(request, fixture.campaign.id);
      fixture.campaign = await popupApi<PopupCampaignRecord>(
        request,
        "PATCH",
        `/cms/popups/${current.id}`,
        { ...writeFromRecord(current), ...changes, expectedVersion: current.version }
      );
      return fixture.campaign;
    },
    refresh: async () => {
      fixture.campaign = await getCampaign(request, fixture.campaign.id);
      return fixture.campaign;
    },
    resetDismissal: async () => {
      const current = await getCampaign(request, fixture.campaign.id);
      fixture.campaign = await popupApi<PopupCampaignRecord>(
        request,
        "POST",
        `/cms/popups/${current.id}/reset-dismissal`,
        { expectedVersion: current.version }
      );
      return fixture.campaign;
    },
    cleanup: async () => {
      await getCampaign(request, fixture.campaign.id).catch(() => null);
      await deletePopupRecord(request, fixture.campaign.id);
      await deleteStaleCampaigns(request, options.label);
    }
  };
  return fixture;
}

export async function deletePopupCampaign(request: APIRequestContext, id: string) {
  await authenticatePopupApi(request);
  await deletePopupRecord(request, id);
}

export async function authenticatePopupApi(request: APIRequestContext) {
  const session = await request.get(`${apiBaseUrl}/auth/session`);
  if (session.ok()) return;
  if (session.status() !== 401) {
    throw new Error(`GET /auth/session failed (${session.status()}): ${await session.text()}`);
  }

  const email = process.env.SEED_SUPER_ADMIN_EMAIL;
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Popup E2E requires SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD.");
  }
  await popupApi(request, "POST", "/auth/login", { email, password, rememberMe: false });
}

async function deleteStaleCampaigns(request: APIRequestContext, label: string) {
  const result = await popupApi<{ items: Array<Pick<PopupCampaignRecord, "id" | "nameEn">> }>(
    request,
    "GET",
    `/cms/popups?q=${encodeURIComponent(`E2E Popup ${label}-`)}&pageSize=100`
  );
  const stale = result.items.filter((campaign) =>
    campaign.nameEn.startsWith(`E2E Popup ${label}-`)
  );
  for (const campaign of stale) await deletePopupRecord(request, campaign.id);
}

async function deletePopupRecord(request: APIRequestContext, id: string) {
  let current = await getCampaign(request, id).catch(() => null);
  if (!current) return;
  if (current.status === "ACTIVE" || (current.status === "DRAFT" && current.activatedAt)) {
    current = await popupApi<PopupCampaignRecord>(request, "POST", `/cms/popups/${id}/archive`, {
      expectedVersion: current.version
    });
  }
  const response = await request.fetch(
    `${apiBaseUrl}/cms/popups/${id}?expectedVersion=${current.version}`,
    { method: "DELETE" }
  );
  if (!response.ok()) {
    throw new Error(
      `DELETE /cms/popups/${id} failed (${response.status()}): ${await response.text()}`
    );
  }
}

function getCampaign(request: APIRequestContext, id: string) {
  return popupApi<PopupCampaignRecord>(request, "GET", `/cms/popups/${id}`);
}

function writeFromRecord(record: PopupCampaignRecord): PopupCampaignWrite {
  const common = {
    kind: record.kind,
    nameAr: record.nameAr,
    nameEn: record.nameEn,
    targetMode: record.targetMode,
    targetPageIds: record.targetPageIds,
    priority: record.priority,
    delayMs: record.delayMs,
    config: record.config,
    sharedMediaId: record.sharedMediaId,
    mediaIdAr: record.mediaIdAr,
    mediaIdEn: record.mediaIdEn
  };
  return record.kind === "CONTACT_FORM"
    ? { ...common, kind: "CONTACT_FORM", contentAr: record.contentAr, contentEn: record.contentEn }
    : { ...common, kind: "OFFER", contentAr: record.contentAr, contentEn: record.contentEn };
}

function localizedPaths(page: CmsPageOption, defaultLanguage: "ar" | "en") {
  const path = (language: "ar" | "en") => {
    const slug = language === "ar" ? page.slugAr : page.slugEn;
    const segments = [language === defaultLanguage ? "" : language, slug].filter(
      (segment) => segment && segment !== "home"
    );
    return segments.length ? `/${segments.join("/")}` : "/";
  };
  return { ar: path("ar"), en: path("en") };
}

export async function popupApi<T>(
  request: APIRequestContext,
  method: "GET" | "PATCH" | "POST",
  path: string,
  data?: unknown
): Promise<T> {
  const response = await request.fetch(`${apiBaseUrl}${path}`, { data, method });
  if (!response.ok()) {
    throw new Error(`${method} ${path} failed (${response.status()}): ${await response.text()}`);
  }
  return response.json() as Promise<T>;
}
