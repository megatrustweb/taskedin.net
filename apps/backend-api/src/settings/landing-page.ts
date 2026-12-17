import {
  publishedPath,
  type PublishedSegment,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";
import type { Prisma } from "@taskedin/database/client";

type Source = Pick<Prisma.TransactionClient, "page" | "publicRedirect">;

// Read the selected branch only on root requests with an active override.
// Re-check every ancestor and redirect so a later rename, unpublish or removal
// can never create a dangling or external root redirect.
export async function landingPath(
  source: Source,
  pageId: string,
  language: SupportedLanguage,
  defaultLanguage: SupportedLanguage
) {
  const pages = new Map<string, PublishedSegment>();
  let id: string | null = pageId;
  while (id) {
    if (pages.has(id) || pages.size >= 32) return null;
    const row: PublishedSegment | null = await source.page.findFirst({
      where: { id, status: "PUBLISHED", purpose: { notIn: ["NOT_FOUND", "HOME"] } },
      select: { id: true, parentId: true, purpose: true, slugAr: true, slugEn: true }
    });
    if (!row) return null;
    pages.set(row.id, row);
    id = row.parentId;
  }
  const page = pages.get(pageId);
  if (!page) return null;
  const path = publishedPath(page, pages, language, defaultLanguage);
  if (!path || path === "/" || path === "/ar" || path === "/en") return null;
  const conflict = await source.publicRedirect.findFirst({
    where: {
      active: true,
      sourcePath: path,
      aliasPageId: null,
      OR: [{ language: null }, { language: language === "ar" ? "AR" : "EN" }]
    },
    select: { id: true }
  });
  return conflict ? null : path;
}
