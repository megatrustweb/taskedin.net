import type { CmsPage } from "../../lib/types";

type PublicRoutePage = Pick<
  CmsPage,
  "id" | "parentId" | "purpose" | "slugAr" | "slugEn" | "status"
>;

export function configuredPublicSiteUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

export function protectedPagePreviewHref(id: string): string {
  return `/pages/${id}/preview`;
}

export function protectedTemplatePreviewHref(id: string): string {
  return `/pages/templates/${id}/preview`;
}

export function protectedBlockPreviewHref(id: string): string {
  return `/pages/blocks/${id}/preview`;
}

export function publishedPageHref(
  page: Pick<CmsPage, "id" | "parent" | "parentId" | "purpose" | "slugAr" | "slugEn" | "status">,
  baseUrl: string | null,
  defaultLanguage: "ar" | "en",
  routePages: readonly PublicRoutePage[] = []
): string | null {
  const configuredBaseUrl = configuredPublicSiteUrl(baseUrl);
  if (!configuredBaseUrl) return null;

  const pagesById = new Map(routePages.map((candidate) => [candidate.id, candidate]));
  const segments: string[] = [];
  const visited = new Set<string>();
  let current: PublicRoutePage | undefined = page;

  while (current) {
    if (
      visited.has(current.id) ||
      current.status !== "PUBLISHED" ||
      current.purpose === "NOT_FOUND"
    ) {
      return null;
    }
    visited.add(current.id);
    const slug = defaultLanguage === "ar" ? current.slugAr : current.slugEn;
    if (!slug) return null;
    segments.unshift(slug);

    const parentId: string | null | undefined =
      current.id === page.id ? (current.parentId ?? page.parent?.id) : current.parentId;
    if (!parentId) break;
    current =
      current.id === page.id && page.parent?.id === parentId
        ? (page.parent ?? undefined)
        : pagesById.get(parentId);
    if (!current) return null;
  }

  try {
    return new URL(`/${segments.join("/")}`, configuredBaseUrl).toString();
  } catch {
    return null;
  }
}
