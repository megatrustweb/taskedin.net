import { after } from "next/server";
import { revalidateTag } from "next/cache";
import { warmupPathsForPublicChange } from "@taskedin/shared-types-validation";
import { getApiBaseUrl } from "../../../../lib/api-base-url";
import { createPublicRevalidationHandler } from "../../../../lib/public-revalidation-handler";
import {
  fetchPublicWarmupManifest,
  warmPublicContent
} from "../../../../lib/public-content-warmup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  let origin = "";
  try {
    const url = new URL(process.env.PUBLIC_REVALIDATION_INTERNAL_URL ?? "");
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/api/internal/public-revalidate"
    )
      throw new Error("CONFIG");
    origin = url.origin;
  } catch {
    if (process.env.PUBLIC_REVALIDATION_ENABLED === "true")
      return new Response(null, { status: 503, headers: { "cache-control": "no-store" } });
  }
  return createPublicRevalidationHandler({
    enabled: process.env.PUBLIC_REVALIDATION_ENABLED === "true",
    secret: process.env.PUBLIC_REVALIDATION_HMAC_SECRET,
    revalidate: revalidateTag,
    schedule: after,
    warm: async (event) => {
      const paths = event.structural
        ? (await fetchPublicWarmupManifest(getApiBaseUrl())).routes.map((route) => route.path)
        : warmupPathsForPublicChange(event);
      if (!paths.length) return;
      const result = await warmPublicContent({ origin, paths });
      console.info(
        JSON.stringify({
          code: "PUBLIC_WARMUP_RESULT",
          id: event.id,
          scope: event.scope,
          ...result
        })
      );
    }
  })(request);
}
