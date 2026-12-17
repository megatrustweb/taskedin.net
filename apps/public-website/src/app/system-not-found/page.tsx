import { notFound } from "next/navigation";
import { headers } from "next/headers";

import { PublicNotFoundPage } from "../public-not-found-page";

// Require the proxy rewrite marker before serving the CMS-managed not-found page.
export default async function SystemNotFoundPage() {
  const headerList = await headers();
  if (headerList.get("x-taskedin-not-found-rewrite") !== "1") notFound();
  return <PublicNotFoundPage />;
}
