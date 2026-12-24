import type { Metadata } from "next";
import { downloadSite, renderDownloadPage, storeLinks, type DownloadQuery } from "./download-site";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppDownloadPage({
  searchParams
}: Readonly<{ searchParams?: DownloadQuery }>) {
  const context = await downloadSite(searchParams);
  return renderDownloadPage(context, storeLinks(context.site, context.language));
}
