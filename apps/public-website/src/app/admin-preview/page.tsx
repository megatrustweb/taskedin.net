import type { Metadata } from "next";
import { headers } from "next/headers";

import { getPublicBootstrap, getPublicCollections } from "../../lib/api-client";
import type { SupportedLanguage } from "../../lib/types";
import { AdminLivePreview, AdminPreviewUnavailable } from "./admin-live-preview.client";
import { previewCollections } from "./preview-collections";
import "./preview.css";
import "./preview-drag.css";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Page preview"
};

function resolveAdminLocale(value: string | string[] | undefined): SupportedLanguage {
  return value === "ar" ? "ar" : "en";
}

// Load public data for the Admin preview frame. Draft changes arrive through the bridge.
export default async function AdminPreviewPage({
  searchParams
}: Readonly<{
  searchParams: Promise<{ adminLocale?: string | string[]; block?: string | string[] }>;
}>) {
  const params = await searchParams;
  const adminLocale = resolveAdminLocale(params.adminLocale);
  try {
    // A block preview can request a smaller collection set than a full composition.
    const [headerList, bootstrap, collections] = await Promise.all([
      headers(),
      getPublicBootstrap(),
      getPublicCollections(previewCollections(params.block), {
        blog: { featuredLimit: 6, pageSize: 24 }
      })
    ]);

    return (
      <AdminLivePreview
        bootstrap={bootstrap}
        collections={collections}
        documentNonce={headerList.get("x-nonce") ?? undefined}
        initialAdminLocale={adminLocale}
      />
    );
  } catch {
    return <AdminPreviewUnavailable adminLocale={adminLocale} />;
  }
}
