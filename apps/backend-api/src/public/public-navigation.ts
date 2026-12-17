import type { Prisma } from "@taskedin/database/client";
import { resolvePublicRoute } from "@taskedin/cms-page-builder-engine";
import {
  resolvePublicNavigationMetadata,
  sanitizePublicCanonicalUrl,
  sanitizePublicInternalUrl,
  type PublicFeatureIconKey,
  type DefaultLanguage,
  type PublicNavigationMetadata,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";
import { resolveFeatureIconKey } from "./public-features.js";
import { addValidationIssue, type PublicValidationIssue } from "./public-site-projection.js";

export function pageRouteSelect() {
  return {
    id: true,
    feature: { select: { iconKey: true, iconMediaId: true } },
    purpose: true,
    slugAr: true,
    slugEn: true,
    parentId: true,
    status: true
  } satisfies Prisma.PageSelect;
}

export const navigationItemSelect = {
  id: true,
  labelAr: true,
  labelEn: true,
  pageId: true,
  externalLinkId: true,
  url: true,
  parentId: true,
  ordering: true,
  visibleInAr: true,
  visibleInEn: true,
  metadata: true
} satisfies Prisma.NavigationItemSelect;

type PublicPageRouteRecord = Prisma.PageGetPayload<{ select: ReturnType<typeof pageRouteSelect> }>;
type PublicNavigationRow = Prisma.NavigationItemGetPayload<{ select: typeof navigationItemSelect }>;

type PublicNavigationNode = Omit<PublicNavigationRow, "metadata"> & {
  featureIconKey?: PublicFeatureIconKey;
  metadata: PublicNavigationMetadata;
  urlAr?: string;
  urlEn?: string;
  children: PublicNavigationNode[];
};

// Resolve a locale-specific URL only when the entire parent chain is published.
function pageUrl(
  pageId: string,
  language: SupportedLanguage,
  defaultLanguage: DefaultLanguage,
  pagesById: ReadonlyMap<string, PublicPageRouteRecord>
): string | undefined {
  const page = pagesById.get(pageId);
  if (!page || page.status !== "PUBLISHED") return undefined;

  if (page.purpose === "HOME") {
    return language === defaultLanguage ? "/" : `/${language}`;
  }

  const parents: PublicPageRouteRecord[] = [];
  const visited = new Set([page.id]);
  let parentId = page.parentId;
  while (parentId) {
    if (visited.has(parentId)) return undefined;
    visited.add(parentId);
    const parent = pagesById.get(parentId);
    if (!parent || parent.status !== "PUBLISHED") return undefined;
    parents.unshift(parent);
    parentId = parent.parentId;
  }

  return (
    sanitizePublicInternalUrl(
      resolvePublicRoute({
        defaultLanguage,
        targetLanguage: language,
        page,
        parents
      }).path
    ) ?? undefined
  );
}

// Omit navigation cycles before attaching child nodes or resolving feature icons.
export function buildPublicNavigation(
  rows: readonly PublicNavigationRow[],
  pages: readonly PublicPageRouteRecord[],
  defaultLanguage: DefaultLanguage,
  validationIssues: PublicValidationIssue[]
): PublicNavigationNode[] {
  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const sortedRows = [...rows].sort(
    (left, right) => left.ordering - right.ordering || left.id.localeCompare(right.id)
  );
  const nodes = sortedRows.map((row): PublicNavigationNode => {
    const resolution = resolvePublicNavigationMetadata(row.metadata);
    if (row.metadata !== null && row.metadata !== undefined && resolution.issues.length > 0) {
      addValidationIssue(validationIssues, "navigation");
    }

    let publicPageId: string | null = null;
    let urlAr: string | undefined;
    let urlEn: string | undefined;
    if (row.pageId) {
      urlAr = pageUrl(row.pageId, "ar", defaultLanguage, pagesById);
      urlEn = pageUrl(row.pageId, "en", defaultLanguage, pagesById);
      if (urlAr && urlEn) publicPageId = row.pageId;
    }

    const node: PublicNavigationNode = {
      id: row.id,
      labelAr: row.labelAr,
      labelEn: row.labelEn,
      pageId: publicPageId,
      externalLinkId: row.externalLinkId,
      url: sanitizePublicCanonicalUrl(row.url),
      parentId: row.parentId,
      ordering: row.ordering,
      visibleInAr: row.visibleInAr,
      visibleInEn: row.visibleInEn,
      metadata: resolution.data,
      children: []
    };
    if (urlAr) node.urlAr = urlAr;
    if (urlEn) node.urlEn = urlEn;
    return node;
  });

  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const cyclicIds = new Set<string>();
  for (const node of nodes) {
    const path = new Set<string>();
    let cursor: PublicNavigationNode | undefined = node;
    while (cursor?.parentId) {
      if (path.has(cursor.id)) {
        for (const id of path) cyclicIds.add(id);
        break;
      }
      path.add(cursor.id);
      cursor = nodesById.get(cursor.parentId);
    }
  }

  const roots: PublicNavigationNode[] = [];
  for (const node of nodes) {
    if (cyclicIds.has(node.id)) continue;
    const parent = node.parentId ? nodesById.get(node.parentId) : undefined;
    const target =
      node.pageId && parent?.metadata.presentation === "megaMenu"
        ? pagesById.get(node.pageId)
        : null;
    if (target?.purpose === "FEATURE_DETAIL" && target.feature) {
      node.featureIconKey = resolveFeatureIconKey(target.feature.iconKey);
      node.metadata = { ...node.metadata };
      if (target.feature.iconMediaId) node.metadata.iconMediaId = target.feature.iconMediaId;
      else delete node.metadata.iconMediaId;
    }
    if (parent && !cyclicIds.has(parent.id)) parent.children.push(node);
    else roots.push({ ...node, parentId: null });
  }
  return roots;
}
