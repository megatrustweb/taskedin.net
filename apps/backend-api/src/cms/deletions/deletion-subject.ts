import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import type { AuthenticatedStaff } from "../../common/decorators/current-staff.decorator.js";
import type { DeletionSubjectDto } from "./deletion.dto.js";

export type Actor = Pick<AuthenticatedStaff, "id" | "permissions">;
export type Tx = Prisma.TransactionClient;
export interface Destination {
  id: string;
  kind:
    | "page"
    | "feature"
    | "blog"
    | "template"
    | "block"
    | "popup"
    | "navigation"
    | "footer"
    | "redirect"
    | "faq"
    | "settings"
    | "other";
  pageId?: string | null;
  titleAr: string;
  titleEn: string;
  status?: string;
}

export const pageFields = {
  id: true,
  titleAr: true,
  titleEn: true,
  slugAr: true,
  slugEn: true,
  purpose: true,
  parentId: true,
  version: true,
  updatedAt: true,
  status: true,
  scheduledAt: true
} as const;
export type PageRow = Prisma.PageGetPayload<{ select: typeof pageFields }>;
const postFields = {
  id: true,
  titleAr: true,
  titleEn: true,
  pageId: true,
  status: true,
  scheduledAt: true,
  updatedAt: true
} as const;
const featureFields = { id: true, pageId: true, updatedAt: true } as const;
const categoryFields = { id: true, slugAr: true, slugEn: true, updatedAt: true } as const;

export function pageEntry(page: PageRow): Destination {
  const { id, titleAr, titleEn, status } = page;
  return { id, pageId: id, titleAr, titleEn, kind: "page", status };
}
export function requireAccess(actor: Actor, kind: DeletionSubjectDto["kind"]) {
  const domain = kind === "page" ? "pages" : kind === "featureCategory" ? "features" : "blog";
  if (
    !actor?.id ||
    !actor.permissions.includes(domain + ".write") ||
    !actor.permissions.includes(domain + (kind === "page" ? ".delete" : ".taxonomy.delete"))
  )
    throw new ForbiddenException();
}
function requireDomainWrite(actor: Actor, domain: string) {
  if (!actor.permissions.includes(domain + ".write")) throw new ForbiddenException();
}
export function canRemovePage(page: PageRow, permissions: readonly string[]) {
  if (!permissions.includes("pages.write") || !permissions.includes("pages.delete")) return false;
  const domain =
    page.purpose === "FEATURE_DETAIL" ? "features" : page.purpose === "BLOG_POST" ? "blog" : null;
  if (
    domain &&
    (!permissions.includes(domain + ".write") || !permissions.includes(domain + ".delete"))
  )
    return false;
  return (
    !(page.status === "PUBLISHED" || page.scheduledAt) ||
    (permissions.includes("pages.publish") &&
      (!domain || permissions.includes(domain + ".publish")))
  );
}

export async function inspectSubject(tx: Tx, request: DeletionSubjectDto, actor: Actor) {
  const { kind, id } = request;
  const args = { where: { id }, select: categoryFields };
  const taxonomy =
    kind === "featureCategory"
      ? await tx.featureCategory.findUnique(args)
      : kind === "blogCategory"
        ? await tx.blogCategory.findUnique(args)
        : kind === "blogTag"
          ? await tx.blogTag.findUnique(args)
          : null;
  if (kind !== "page" && !taxonomy) throw new NotFoundException("Taxonomy record not found.");
  const allPages = await tx.page.findMany({ select: pageFields, orderBy: { id: "asc" } });
  const byId = new Map(allPages.map((p) => [p.id, p]));
  const owner = kind === "page" ? byId.get(id) : undefined;
  if (kind === "page" && !owner) throw new NotFoundException("Page not found.");
  if (owner?.purpose === "FEATURE_DETAIL") requireDomainWrite(actor, "features");
  if (owner?.purpose === "BLOG_POST") requireDomainWrite(actor, "blog");

  const features =
    kind === "featureCategory" || kind === "page"
      ? await tx.feature.findMany({
          where: kind === "page" ? { pageId: id } : { categoryId: id },
          select: featureFields,
          orderBy: { id: "asc" }
        })
      : [];
  const posts =
    kind === "featureCategory"
      ? []
      : await tx.blogPost.findMany({
          where:
            kind === "page"
              ? { pageId: id }
              : kind === "blogCategory"
                ? { categoryId: id }
                : { tags: { some: { tagId: id } } },
          select: postFields,
          orderBy: { id: "asc" }
        });
  const pageIds = new Set(
    owner
      ? [owner.id]
      : [...features.map((f) => f.pageId), ...posts.flatMap((p) => (p.pageId ? [p.pageId] : []))]
  );
  const pages = allPages.filter((p) => pageIds.has(p.id));
  if (features.length || posts.length) {
    if (features.length) requireDomainWrite(actor, "features");
    if (posts.length) requireDomainWrite(actor, "blog");
  }
  const assigned: Destination[] = owner
    ? []
    : [
        ...features.map((f) => ({
          ...pageEntry(byId.get(f.pageId)!),
          id: f.id,
          kind: "feature" as const
        })),
        ...posts.map(({ id, pageId, titleAr, titleEn, status, scheduledAt }) => ({
          id,
          pageId,
          titleAr,
          titleEn,
          status: scheduledAt ? "SCHEDULED" : status,
          kind: "blog" as const
        }))
      ];
  const mayDelete =
    pages.every((page) => canRemovePage(page, actor.permissions)) &&
    posts.every(
      (post) =>
        !(post.scheduledAt || post.status === "PUBLISHED") ||
        (actor.permissions.includes("blog.publish") && actor.permissions.includes("pages.publish"))
    );
  return {
    owner,
    taxonomy,
    features,
    posts,
    pageIds,
    pages,
    allPages,
    assigned,
    canDelete: !owner || mayDelete,
    canCascade:
      !owner &&
      assigned.length > 0 &&
      actor.permissions.includes("pages.write") &&
      actor.permissions.includes("pages.delete") &&
      actor.permissions.includes(kind === "featureCategory" ? "features.delete" : "blog.delete") &&
      mayDelete
  };
}
export type Subject = Awaited<ReturnType<typeof inspectSubject>>;
export type ReferenceSubject = Pick<
  Subject,
  "taxonomy" | "owner" | "allPages" | "features" | "posts" | "pageIds"
>;
