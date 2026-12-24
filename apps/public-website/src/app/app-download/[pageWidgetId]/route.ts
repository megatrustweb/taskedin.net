import { getPublicAppDownloadScan, PublicApiError } from "../../../lib/api-client";
import { appDownloadFailureResponse, appDownloadRedirectResponse } from "../app-download-response";

type AppDownloadRouteContext = {
  params: Promise<{ pageWidgetId: string }>;
};

export async function GET(request: Request, context: AppDownloadRouteContext) {
  const { pageWidgetId } = await context.params;

  try {
    const scan = await getPublicAppDownloadScan(
      pageWidgetId,
      request.headers.get("user-agent") ?? undefined
    );
    if (scan.platform === "other") {
      const lang = new URL(request.url).searchParams.get("lang");
      const locale = lang === "ar" || lang === "en" ? "?lang=" + lang : "";
      const chooser = `/app-download/${encodeURIComponent(pageWidgetId)}/options${locale}`;
      return appDownloadRedirectResponse(chooser);
    }
    if (!scan.destinationUrl) return appDownloadFailureResponse(503);
    return appDownloadRedirectResponse(scan.destinationUrl);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) {
      return appDownloadFailureResponse(404);
    }
    return appDownloadFailureResponse(503);
  }
}
