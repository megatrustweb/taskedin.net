import type {
  PublicPageTreeLocaleAvailability,
  SupportedLanguage
} from "@taskedin/shared-types-validation";

interface PageTreeRouteRow {
  id: string;
  parentId: string | null;
  purpose: string | null;
  slugAr: string;
  slugEn: string;
}

const storedRouteSlugPattern = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;

function hasLocalizedRoute(
  page: PageTreeRouteRow,
  pagesById: ReadonlyMap<string, PageTreeRouteRow>,
  language: SupportedLanguage
): boolean {
  if (page.purpose === "HOME") return page.parentId === null;

  const visited = new Set<string>();
  let current = page;
  while (true) {
    if (visited.has(current.id) || current.purpose === "HOME") return false;
    visited.add(current.id);

    const slug = language === "ar" ? current.slugAr : current.slugEn;
    if (slug.length > 200 || !storedRouteSlugPattern.test(slug)) return false;
    if (!current.parentId) return true;

    const parent = pagesById.get(current.parentId);
    if (!parent) return false;
    current = parent;
  }
}

export function pageTreeLocaleAvailability(
  page: PageTreeRouteRow,
  pagesById: ReadonlyMap<string, PageTreeRouteRow>
): PublicPageTreeLocaleAvailability {
  return {
    ar: hasLocalizedRoute(page, pagesById, "ar"),
    en: hasLocalizedRoute(page, pagesById, "en")
  };
}
