export function shouldProbeCmsRoute(pathname: string, method: string) {
  if (method !== "GET" && method !== "HEAD") return false;
  if (
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest"
  ) {
    return false;
  }
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/_taskedin/") ||
    pathname === "/__sandbox" ||
    pathname.startsWith("/__sandbox/") ||
    pathname === "/admin-preview" ||
    pathname === "/app-download" ||
    pathname.startsWith("/app-download/") ||
    pathname === "/system-not-found" ||
    pathname.startsWith("/api/") ||
    pathname === "/uploads" ||
    pathname.startsWith("/uploads/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/backgrounds/")
  ) {
    return false;
  }
  return true;
}

export function decodeCmsPathname(pathname: string): string {
  try {
    return decodeURI(pathname);
  } catch {
    return pathname;
  }
}

export function safeRedirectStatus(statusCode?: number | null) {
  return statusCode === 301 || statusCode === 302 || statusCode === 307 || statusCode === 308
    ? statusCode
    : 307;
}

export function secondaryLanguageFallbackPath(
  pathname: string,
  defaultLanguage: "ar" | "en"
): string | null {
  const segments = pathname.split("/").filter(Boolean);
  if (pathname === "/" || segments[0] === "ar" || segments[0] === "en") return null;
  const secondary = defaultLanguage === "ar" ? "en" : "ar";
  return `/${secondary}/${segments.join("/")}`;
}
