import { useMemo } from "react";
import { hasPermission } from "../../lib/rbac";
import {
  cmsExternalLinkTypes,
  type CmsDestinationOptions,
  type CmsExternalLinkType
} from "../../components/cta/use-cms-destination-options";
import type { useAuth } from "../../lib/auth-context";
import type { PopupPreviewResources } from "./popup-preview-frame";
import type { PopupCampaignDetail, PopupTypeDefaults } from "./types";

export const emptyPopupEditorOptions: CmsDestinationOptions = { pages: [], externalLinks: [] };
export const emptyPopupPreviewResources: PopupPreviewResources = {
  defaultLanguage: "ar",
  externalLinks: [],
  media: [],
  pages: []
};

export function usePopupResourceAccess(staff: ReturnType<typeof useAuth>["staff"]) {
  const media = hasPermission(staff, "media.read");
  const links = hasPermission(staff, "external_links.read");
  const settings = hasPermission(staff, "settings.read");
  return useMemo(() => ({ media, links, settings }), [media, links, settings]);
}

export type PopupResourceAccess = ReturnType<typeof usePopupResourceAccess>;

export async function loadPopupEditorData(
  api: ReturnType<typeof useAuth>["api"],
  access: PopupResourceAccess,
  popupId?: string
): Promise<{
  detail: PopupCampaignDetail | null;
  types: PopupTypeDefaults[];
  options: CmsDestinationOptions;
  previewResources: PopupPreviewResources;
}> {
  try {
    const [detail, types, media, pages, externalLinks, settings] = await Promise.all([
      popupId ? api.popups.get(popupId) : null,
      popupId ? null : api.popups.types(),
      access.media ? api.mediaOptions() : [],
      api.pageOptions(),
      access.links ? api.externalLinks() : [],
      access.settings ? api.siteSettings().catch(() => null) : null
    ]);
    const allowedLinkTypes = new Set<string>(cmsExternalLinkTypes);
    return {
      detail,
      types: types?.items ?? [],
      options: {
        externalLinks: externalLinks.flatMap((link) =>
          link.status !== "ARCHIVED" && allowedLinkTypes.has(link.type)
            ? [{ ...link, type: link.type as CmsExternalLinkType }]
            : []
        ),
        pages
      },
      previewResources: {
        access,
        defaultLanguage: settings?.defaultLanguage?.toLowerCase() === "en" ? "en" : "ar",
        externalLinks,
        media,
        pages
      }
    };
  } catch (reason) {
    const detail = reason instanceof Error ? `: ${reason.message}` : ".";
    throw new Error(`Popup loaded, but editor resources are unavailable${detail}`, {
      cause: reason
    });
  }
}
