import { NextResponse, type NextRequest } from "next/server";
import { createDocumentSecurityContext } from "@taskedin/shared-types-validation";
import { getApiBaseUrl } from "./lib/api-base-url";
import { DOWNLOAD_LANGUAGE_COOKIE, downloadLanguage } from "./lib/download-language";
import { defaultLanguageFromEnv, normalizeSupportedLanguage } from "./lib/i18n";
import { publicDesignProxy } from "./lib/public-design-proxy";
import { decodeCmsPathname, shouldProbeCmsRoute } from "./lib/public-route-proxy";
import { probePublicRouteResolution } from "./lib/public-route-resolution";
import { PUBLIC_STYLE_ASSETS } from "./lib/public-style-assets.generated";

function documentSecurity(request: NextRequest) {
  return createDocumentSecurityContext({
    adminSiteUrl: process.env.ADMIN_SITE_URL,
    deploymentEnvironment: process.env.APP_ENV ?? process.env.NODE_ENV,
    pathname: request.nextUrl.pathname,
    publicSiteUrl: process.env.PUBLIC_SITE_URL,
    requestHost: request.headers.get("host"),
    target: "public"
  });
}

function secureResponse<T extends NextResponse>(response: T, contentSecurityPolicy: string) {
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return response;
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/uploads/public-design/")) {
    return publicDesignProxy(request);
  }
  const security = documentSecurity(request);
  const defaultLanguage = defaultLanguageFromEnv();
  const cmsPathname = decodeCmsPathname(request.nextUrl.pathname);
  const firstSegment = cmsPathname.split("/").filter(Boolean)[0];
  const isPrivatePreview = cmsPathname === "/admin-preview/private";
  const language =
    firstSegment === "app-download"
      ? downloadLanguage(
          request.nextUrl.searchParams.get("lang"),
          request.cookies.get(DOWNLOAD_LANGUAGE_COOKIE)?.value,
          request.headers.get("accept-language")
        )
      : isPrivatePreview
        ? normalizeSupportedLanguage(request.nextUrl.searchParams.get("lang"))
        : firstSegment === "ar" || firstSegment === "en"
          ? normalizeSupportedLanguage(firstSegment)
          : defaultLanguage;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-taskedin-not-found-rewrite");
  requestHeaders.set("content-security-policy", security.contentSecurityPolicy);
  requestHeaders.set("x-nonce", security.nonce);
  requestHeaders.set("x-taskedin-language", language);
  requestHeaders.set("x-taskedin-original-path", request.nextUrl.pathname);
  const response = secureResponse(
    NextResponse.next({ request: { headers: requestHeaders } }),
    security.contentSecurityPolicy
  );

  if (isPrivatePreview) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
  if (!shouldProbeCmsRoute(cmsPathname, request.method)) {
    return response;
  }

  const resolution = await probePublicRouteResolution(getApiBaseUrl(), cmsPathname);
  if (resolution?.kind === "redirect") {
    const destination = new URL(resolution.targetPath, request.url);
    if (resolution.preserveSearch) destination.search = request.nextUrl.search;
    return secureResponse(
      NextResponse.redirect(destination, resolution.statusCode),
      security.contentSecurityPolicy
    );
  }

  if (resolution?.kind === "missing" && cmsPathname !== "/") {
    const destination = request.nextUrl.clone();
    destination.pathname = "/system-not-found";
    destination.search = "";
    requestHeaders.set("x-taskedin-not-found-rewrite", "1");
    requestHeaders.set("x-taskedin-language", resolution.language);
    return secureResponse(
      NextResponse.rewrite(destination, {
        headers: { "x-robots-tag": "noindex" },
        request: { headers: requestHeaders },
        status: 404
      }),
      security.contentSecurityPolicy
    );
  }

  if (resolution?.kind === "found") {
    requestHeaders.set("x-taskedin-language", resolution.language);
    const found = secureResponse(
      NextResponse.next({ request: { headers: requestHeaders } }),
      security.contentSecurityPolicy
    );
    // Start the large Home stylesheet with the document headers. The normal
    // renderer still owns the stylesheet link, its order and its application.
    if (
      request.method === "GET" &&
      !request.headers.has("rsc") &&
      request.headers.get("accept")?.includes("text/html") &&
      (cmsPathname === "/" || cmsPathname === `/${resolution.language}`)
    ) {
      found.headers.append(
        "Link",
        `<${PUBLIC_STYLE_ASSETS.home}>; rel=preload; as=style; fetchpriority=high`
      );
    }
    return found;
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!api|uploads|_next/static|_next/image|_taskedin|__sandbox|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest).*)",
    "/uploads/public-design/:file",
    "/uploads/public-design/:key([a-f0-9]{64})/:file"
  ]
};
