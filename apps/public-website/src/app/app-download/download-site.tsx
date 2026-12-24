import { AppDownloadChoice } from "../../components/app-download/app-download-choice";
import { getPublicBootstrap } from "../../lib/api-client";
import { headers } from "next/headers";
import { normalizeSupportedLanguage } from "../../lib/i18n";
import type { PublicBootstrap } from "../../lib/types";

export type DownloadQuery = Promise<{ lang?: string | string[] }>;
export async function downloadSite(searchParams?: DownloadQuery) {
  const [site, query, context] = await Promise.all([
    getPublicBootstrap().catch(() => null),
    searchParams,
    headers()
  ]);
  const requested = query?.lang;
  const language =
    requested === "ar" || requested === "en"
      ? requested
      : normalizeSupportedLanguage(context.get("x-taskedin-language"));
  return { site, language };
}
export async function renderDownloadPage(
  { site, language }: Awaited<ReturnType<typeof downloadSite>>,
  links: {
    iosUrl?: string | null;
    androidUrl?: string | null;
    state?: "not-found" | "unavailable";
  } = {}
) {
  if (site?.siteSettings?.visitorNotice === "maintenance") {
    const { MaintenanceBlock } = await import("../../components/maintenance/maintenance-block");
    return <MaintenanceBlock data={{ ...site, language }} serverTime={Date.now()} />;
  }
  return <AppDownloadChoice site={site} language={language} {...links} />;
}

export function storeLinks(site: PublicBootstrap | null, language: "ar" | "en") {
  const visible = language === "ar" ? "visibleInAr" : "visibleInEn";
  const link = (key: string) =>
    site?.externalLinks.find(
      (item) => item.key === key && item.isActive !== false && item[visible] !== false
    )?.url;
  return { iosUrl: link("app_store"), androidUrl: link("google_play") };
}
