import { sanitizePublicCanonicalUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";

import { shouldProbeCmsRoute } from "../../lib/public-route-proxy";

const reserved =
  /^(?:admin(?:-preview)?|api|app-download|auth|backgrounds|brand|download|login|logout|preview|reset-password|system-not-found|uploads)$/i;

export function previewDestination(href: string, location: Pick<Location, "origin" | "pathname">) {
  if (!sanitizePublicCanonicalUrl(href)) return null;
  const url = new URL(href, location.origin);
  if (url.username || url.password) return null;
  if (url.origin !== location.origin) return { host: url.host, path: null };

  const path = url.pathname;
  if ((url.hash && path === location.pathname) || !shouldProbeCmsRoute(path, "GET")) return null;
  const segments = path.split("/").filter(Boolean).map(decodeURIComponent);
  if (segments.some((part) => !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,159}$/u.test(part)))
    return null;
  const first = /^(ar|en)$/i.test(segments[0] ?? "") ? segments[1] : segments[0];
  if (first && reserved.test(first)) return null;

  // Keep only public collection filters. Campaign, search and signed parameters stay on the anchor.
  const filters = new URLSearchParams();
  for (const key of ["category", "tag", "page"]) {
    const value = url.searchParams.get(key);
    if (value && /^[\p{L}\p{N}_-]{1,120}$/u.test(value)) filters.set(key, value);
  }
  return { host: url.host, path: path + (filters.size ? "?" + filters : "") };
}

export function previewImage(source: string | null, origin: string) {
  if (!source || !sanitizePublicCanonicalUrl(source)) return null;
  const url = new URL(source, origin);
  if (url.origin !== origin || url.username || url.password) return null;
  if (url.pathname === "/_next/image") {
    const image = url.searchParams.get("url") ?? "";
    const width = url.searchParams.get("w") ?? "";
    const quality = url.searchParams.get("q") ?? "";
    if (
      !image.startsWith("/uploads/") ||
      !previewImage(image, origin) ||
      !/^\d{1,4}$/.test(width) ||
      !/^\d{1,2}$/.test(quality)
    )
      return null;
    return "/_next/image?url=" + encodeURIComponent(image) + "&w=" + width + "&q=" + quality;
  }
  return !url.search &&
    /^\/(?:uploads\/(?:public-design|media)|brand|backgrounds|_next\/static\/media)\/.+\.(?:png|jpe?g|webp|avif|svg)$/i.test(
      url.pathname
    )
    ? url.pathname
    : null;
}

export function linkDetails(link: HTMLAnchorElement) {
  const label = link.querySelector(
    "h1,h2,h3,h4,h5,h6,.cms-link__letter-face--front,.shell-nav-label"
  );
  const title = (label?.textContent || link.getAttribute("aria-label") || link.innerText)
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 180);
  const description = (
    link.getAttribute("aria-description") ||
    link.querySelector("p")?.textContent ||
    link.title
  )
    .trim()
    .slice(0, 240);
  const image = link.querySelector("img");
  return {
    title,
    description: description === title ? "" : description,
    image: previewImage(image?.currentSrc || image?.src || null, location.origin)
  };
}
