export function normalizePageSlug(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export function canonicalPageUrl(
  siteUrl: string,
  language: "ar" | "en",
  slug: string,
  parentSlug?: string,
  defaultLanguage: "ar" | "en" = "ar"
): string {
  if (!slug) return "";
  try {
    const base = new URL(siteUrl);
    const path = [language === defaultLanguage ? "" : language, parentSlug, slug]
      .filter(Boolean)
      .join("/");
    return new URL(`/${path}`, base).toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}
