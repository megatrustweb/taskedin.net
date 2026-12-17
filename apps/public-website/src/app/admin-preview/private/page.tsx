import type { Metadata } from "next";
import { headers } from "next/headers";
import { PrivatePreview } from "./private-preview.client";
import { renderPrivatePage } from "./render-private-page";

export const metadata: Metadata = {
  robots: { index: false, follow: false, noarchive: true },
  description: null,
  openGraph: null,
  twitter: null,
  referrer: "no-referrer",
  title: null
};

// Keep private page details out of the initial response and social previews.
export default async function PrivatePreviewPage() {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const language = requestHeaders.get("x-taskedin-language") === "ar" ? "ar" : "en";

  // The opaque fragment never reaches the document URL, routing cache or referrer.
  // This server function authorizes it with the API before rendering any private data.
  async function previewAction(token: string) {
    "use server";
    try {
      return await renderPrivatePage(token, language, nonce);
    } catch {
      return null;
    }
  }
  return <PrivatePreview language={language} previewAction={previewAction} />;
}
