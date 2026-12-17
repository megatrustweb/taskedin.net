import { sanitizePublicInternalUrl } from "./public-url-sanitizers.ts";

export type PublishedSegment = {
  id: string;
  parentId: string | null;
  purpose: string | null;
  slugAr: string;
  slugEn: string;
  localeAvailability?: { ar: boolean; en: boolean };
};

// Slugs are managed by Pages. A launch destination can only reference that tree.
export function publishedPath(
  page: PublishedSegment,
  pages: ReadonlyMap<string, PublishedSegment>,
  language: "ar" | "en",
  defaultLanguage: "ar" | "en"
): string | null {
  const parts: string[] = [];
  let current: PublishedSegment | undefined = page;
  const visited = new Set<string>();
  while (current) {
    if (
      visited.has(current.id) ||
      current.localeAvailability?.[language] === false ||
      current.purpose === "NOT_FOUND"
    )
      return null;
    visited.add(current.id);
    if (current.purpose === "HOME") {
      if (parts.length || current.parentId) return null;
      break;
    }
    const segment = language === "ar" ? current.slugAr : current.slugEn;
    if (!segment || segment.length > 200 || !/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(segment))
      return null;
    parts.unshift(segment);
    if (!current.parentId) break;
    current = pages.get(current.parentId);
    if (!current) return null;
  }
  if (
    parts[0] &&
    [
      "ar",
      "en",
      "api",
      "admin-preview",
      "app-download",
      "system-not-found",
      "brand",
      "backgrounds",
      "uploads"
    ].includes(parts[0])
  )
    return null;
  if (language !== defaultLanguage) parts.unshift(language);
  const path = "/" + parts.join("/");
  return path.length <= 2048 && sanitizePublicInternalUrl(path) === path ? path : null;
}
