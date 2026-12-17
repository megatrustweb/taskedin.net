import {
  isLocalSiteHost,
  isSafePublicHttpUrl,
  sanitizePublicCanonicalUrl
} from "./public-url-sanitizers.ts";

export type SiteAddressField = "siteUrl" | "adminUrl" | "apiUrl";

/** These are published addresses, never transport targets for authenticated or server-side requests. */
export function normalizedSiteAddress(
  input: string | null | undefined,
  field: SiteAddressField,
  environment?: string
): string | null {
  const value = input?.trim();
  if (
    !value ||
    !/^https?:\/\/[^/]/i.test(value) ||
    /[?#]/.test(value) ||
    !isSafePublicHttpUrl(value)
  )
    return null;
  const url = new URL(value);
  if (url.username || url.password) return null;
  const deployed = environment === "staging" || environment === "production";
  if (deployed && (url.protocol !== "https:" || isLocalSiteHost(url.hostname))) return null;
  if (field === "apiUrl") {
    if (url.pathname !== "/api/v1" && url.pathname !== "/api/v1/") return null;
    return url.origin + "/api/v1";
  }
  return url.pathname === "/" ? url.origin : null;
}

/** A local seed should not override a real origin selected by the operator. */
export function publicSiteOrigin(
  saved?: string | null,
  configured?: string | null,
  environment?: string
): string | null {
  const site = normalizedSiteAddress(saved, "siteUrl", environment);
  const fallback = normalizedSiteAddress(configured, "siteUrl", environment);
  if (!site) return fallback;
  if (
    fallback &&
    isLocalSiteHost(new URL(site).hostname) &&
    !isLocalSiteHost(new URL(fallback).hostname)
  )
    return fallback;
  return site;
}

/** Search previews and public metadata use the same rules for explicit canonical links. */
export function publishedSiteLink(input: string | null | undefined, siteOrigin: string) {
  const value = sanitizePublicCanonicalUrl(input);
  if (!value) return;
  if (value.startsWith("/")) return siteOrigin + value;
  const url = new URL(value);
  if (url.username || url.password) return;
  if (!isLocalSiteHost(url.hostname)) return value;
  return siteOrigin + url.pathname + url.search + url.hash;
}
