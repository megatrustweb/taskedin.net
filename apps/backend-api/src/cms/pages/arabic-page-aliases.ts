import { ConflictException } from "@nestjs/common";
import type { Page, Prisma } from "@taskedin/database/client";
import { sanitizePublicInternalUrl } from "@taskedin/shared-types-validation";

type Route = Pick<Page, "id" | "parentId" | "slugAr" | "purpose" | "status">;
function routePath(pages: Map<string, Route>, page: Route) {
  const segments: string[] = [];
  const seen = new Set<string>();
  let current: Route | undefined = page;
  while (current) {
    if (seen.has(current.id) || current.status !== "PUBLISHED" || current.purpose === "NOT_FOUND")
      return;
    seen.add(current.id);
    if (current.purpose !== "HOME") segments.unshift(current.slugAr);
    if (!current.parentId) return "/" + segments.join("/");
    current = pages.get(current.parentId);
  }
}

export function changedArabicPaths(rows: Route[], previous: Route, defaultArabic: boolean) {
  const current = new Map(rows.map((row) => [row.id, row]));
  const before = new Map(current).set(previous.id, previous);
  const sources = (path: string) => (defaultArabic ? [path, "/ar" + path] : ["/ar" + path]);
  return rows.flatMap((row) => {
    const from = routePath(before, before.get(row.id)!);
    const to = routePath(current, row);
    if (!from || !to || from === to || from === "/" || to === "/") return [];
    return [
      {
        id: row.id,
        from: sources(from),
        to: sources(to),
        targetPath: defaultArabic ? to : "/ar" + to
      }
    ];
  });
}

// Only manage redirects owned by the page. Editorial redirects have no owner.
export async function preserveArabicPaths(
  tx: Prisma.TransactionClient,
  previous: Route,
  page: Route,
  actorId?: string
) {
  if (
    previous.status !== "PUBLISHED" ||
    previous.purpose === "NOT_FOUND" ||
    (previous.slugAr === page.slugAr && previous.parentId === page.parentId)
  )
    return;
  const settings = await tx.siteSettings.findUnique({
    where: { singletonKey: "site" },
    select: { defaultLanguage: true }
  });
  const rows = await tx.page.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, parentId: true, status: true, purpose: true, slugAr: true }
  });
  const changes = changedArabicPaths(rows, previous, settings?.defaultLanguage !== "EN");
  if (!changes.length) return;
  const redirects = await tx.publicRedirect.findMany({
    where: {
      active: true,
      OR: [{ language: "AR" }, { language: null }],
      sourcePath: { in: changes.flatMap((c) => [...c.from, ...c.to]) }
    },
    select: { aliasPageId: true, sourcePath: true }
  });
  const existing = new Map(redirects.map((row) => [row.sourcePath, row.aliasPageId]));
  const create: Prisma.PublicRedirectCreateManyInput[] = [];
  for (const change of changes) {
    const { id, targetPath } = change;
    if (
      targetPath.length > 2048 ||
      !sanitizePublicInternalUrl(targetPath) ||
      change.to.some((path) => existing.has(path) && existing.get(path) !== id)
    ) {
      throw new ConflictException({
        code: "PAGE_PATH_CONFLICT",
        message: "The new Arabic path is unavailable."
      });
    }
    await tx.publicRedirect.deleteMany({
      where: { aliasPageId: id, language: "AR", sourcePath: { in: change.to } }
    });
    await tx.publicRedirect.updateMany({
      where: { aliasPageId: id, language: "AR" },
      data: { targetPath, updatedById: actorId }
    });
    for (const sourcePath of change.from) {
      if (existing.has(sourcePath)) continue;
      create.push({
        sourcePath,
        targetPath,
        aliasPageId: id,
        language: "AR",
        statusCode: 301,
        createdById: actorId,
        updatedById: actorId
      });
    }
  }
  if (create.length) await tx.publicRedirect.createMany({ data: create });
}
