import type { PageStatus } from "../../lib/types";
import type { PageListScope } from "../../features/page-builder/pages/editorial-paths";

export const pagesPageSizeOptions = [10, 20, 50, 100, 200] as const;

export interface PagesQueryState {
  status: PageStatus | "";
  templateId: string;
  parentId: string;
  categoryId?: string;
  tagId?: string;
  search: string;
  page: number;
  pageSize: (typeof pagesPageSizeOptions)[number];
}

export type EditorialTaxonomyFilters = Pick<PagesQueryState, "categoryId" | "tagId">;

function positiveInteger(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function pageSize(value: string | null): PagesQueryState["pageSize"] {
  const parsed = Number(value);
  return pagesPageSizeOptions.includes(parsed as PagesQueryState["pageSize"])
    ? (parsed as PagesQueryState["pageSize"])
    : 20;
}

function status(value: string | null, fallback: PageStatus | ""): PageStatus | "" {
  return value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED" ? value : fallback;
}

function taxonomyId(value: string | null) {
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase()
    : undefined;
}

export function parsePagesQuery(
  params: Pick<URLSearchParams, "get">,
  initialStatus: PageStatus | "" = "",
  scope: PageListScope = "general"
): PagesQueryState {
  const categoryId = scope !== "general" ? taxonomyId(params.get("categoryId")) : undefined;
  const tagId = scope === "blogs" ? taxonomyId(params.get("tagId")) : undefined;
  return {
    status: status(params.get("status"), initialStatus),
    templateId:
      (scope === "general" ? params.get("templateId") : taxonomyId(params.get("templateId"))) ?? "",
    parentId: scope === "general" ? (params.get("parentId") ?? "") : "",
    ...(categoryId ? { categoryId } : {}),
    ...(tagId ? { tagId } : {}),
    search: params.get("search")?.trim() ?? "",
    page: positiveInteger(params.get("page"), 1),
    pageSize: pageSize(params.get("pageSize"))
  };
}

export function serializePagesQuery(state: PagesQueryState): string {
  const params = new URLSearchParams();
  if (state.status) params.set("status", state.status);
  if (state.templateId) params.set("templateId", state.templateId);
  if (state.parentId) params.set("parentId", state.parentId);
  if (state.categoryId) params.set("categoryId", state.categoryId);
  if (state.tagId) params.set("tagId", state.tagId);
  if (state.search.trim()) params.set("search", state.search.trim());
  params.set("page", String(state.page));
  params.set("pageSize", String(state.pageSize));
  return params.toString();
}
