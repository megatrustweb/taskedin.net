import { hasPermission } from "../../lib/rbac";
import type {
  AuthenticatedStaff,
  BrandingSettings,
  MediaFile,
  SiteSettings
} from "../../lib/types";

export interface AdminShellApi {
  branding(): Promise<BrandingSettings>;
  siteSettings(): Promise<SiteSettings>;
  mediaOptions(): Promise<MediaFile[]>;
}

export interface AdminShellData {
  branding: BrandingSettings | null;
  siteSettings: SiteSettings | null;
  media: MediaFile[];
}

export async function loadAdminShellData(
  api: AdminShellApi,
  staff: Pick<AuthenticatedStaff, "permissions">
): Promise<AdminShellData> {
  const [brandingResult, siteResult] = await Promise.allSettled([
    hasPermission(staff, "branding.read") ? api.branding() : null,
    hasPermission(staff, "settings.read") ? api.siteSettings() : null
  ]);
  const branding = brandingResult.status === "fulfilled" ? brandingResult.value : null;
  const siteSettings = siteResult.status === "fulfilled" ? siteResult.value : null;
  let media: MediaFile[] = [];

  if (
    hasPermission(staff, "media.read") &&
    (branding?.lightLogoMediaId ||
      branding?.primaryLogoMediaId ||
      hasPermission(staff, "pages.write"))
  ) {
    const [mediaResult] = await Promise.allSettled([api.mediaOptions()]);
    if (mediaResult?.status === "fulfilled") media = mediaResult.value;
  }

  return { branding, siteSettings, media };
}
