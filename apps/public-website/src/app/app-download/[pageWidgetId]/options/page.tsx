import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { downloadSite, renderDownloadPage, type DownloadQuery } from "../../download-site";
import { getPublicAppDownloadOptions, isPublicApiNotFound } from "../../../../lib/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false }
};

// Resolve the current store links for the download widget identified by the QR code.
export default async function AppDownloadOptionsPage({
  params,
  searchParams
}: Readonly<{ params: Promise<{ pageWidgetId: string }>; searchParams?: DownloadQuery }>) {
  const { pageWidgetId } = await params;
  const context = downloadSite(searchParams);

  try {
    const options = await getPublicAppDownloadOptions(pageWidgetId);
    return renderDownloadPage(await context, {
      androidUrl: options.androidUrl,
      iosUrl: options.iosUrl
    });
  } catch (error) {
    // Missing widgets return 404. Temporary API failures keep the chooser available.
    if (isPublicApiNotFound(error)) notFound();
    return renderDownloadPage(await context);
  }
}
