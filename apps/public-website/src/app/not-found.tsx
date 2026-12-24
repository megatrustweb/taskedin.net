import { headers } from "next/headers";

import { decodeCmsPathname, shouldProbeCmsRoute } from "../lib/public-route-proxy";
import { PublicNotFoundPage, StandaloneNotFound } from "./public-not-found-page";
import { publicRouteData } from "./public-route-data";

export default async function NotFound() {
  // Next also serializes the root fallback on successful initial visits.
  // Do not ship a second full shell or fetch a CMS 404 for a resolved page.
  const request = await headers();
  const original = request.get("x-taskedin-original-path");
  if (original && !request.has("x-taskedin-not-found-rewrite")) {
    const path = decodeCmsPathname(original);
    if (shouldProbeCmsRoute(path, "GET") && !path.startsWith("/admin-preview/")) {
      const resolved = await publicRouteData(path).catch(() => null);
      if (resolved?.page) return <StandaloneNotFound language={resolved.language} />;
    }
  }
  return <PublicNotFoundPage />;
}
