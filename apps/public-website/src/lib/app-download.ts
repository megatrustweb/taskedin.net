import { siteBaseUrl } from "./seo";

export function appDownloadTrackingUrl(siteUrl: string | null | undefined, pageWidgetId: string) {
  return `${siteBaseUrl(siteUrl)}/app-download/${encodeURIComponent(pageWidgetId)}`;
}
