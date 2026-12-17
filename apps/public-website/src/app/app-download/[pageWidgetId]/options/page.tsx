import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppDownloadChoice } from "../../../../components/app-download/app-download-choice";
import { getPublicAppDownloadOptions, isPublicApiNotFound } from "../../../../lib/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false }
};

// Resolve the current store links for the download widget identified by the QR code.
export default async function AppDownloadOptionsPage({
  params
}: Readonly<{ params: Promise<{ pageWidgetId: string }> }>) {
  const { pageWidgetId } = await params;

  try {
    const options = await getPublicAppDownloadOptions(pageWidgetId);
    return <AppDownloadChoice androidUrl={options.androidUrl} iosUrl={options.iosUrl} />;
  } catch (error) {
    // Missing widgets return 404. Temporary API failures keep the chooser available.
    if (isPublicApiNotFound(error)) notFound();
    return <AppDownloadChoice />;
  }
}
