import type { PopupCampaignStatus, PopupTargetMode } from "@taskedin/shared-types-validation";

export const popupPageSizeOptions = [10, 20, 50, 100, 200] as const;
export const popupSortOptions = [
  "updatedAt",
  "nameEn",
  "status",
  "targetMode",
  "delayMs",
  "priority"
] as const;

export interface PopupsQueryState {
  q: string;
  status: PopupCampaignStatus | "";
  targetMode: PopupTargetMode | "";
  page: number;
  pageSize: (typeof popupPageSizeOptions)[number];
  sort: (typeof popupSortOptions)[number];
  direction: "asc" | "desc";
}

export function parsePopupsQuery(params: Pick<URLSearchParams, "get">): PopupsQueryState {
  const status = params.get("status");
  const targetMode = params.get("targetMode");
  const size = Number(params.get("pageSize"));
  const sort = params.get("sort");
  const direction = params.get("direction");
  const page = Number(params.get("page"));
  return {
    q: params.get("q")?.trim().slice(0, 120) ?? "",
    status: status === "DRAFT" || status === "ACTIVE" || status === "ARCHIVED" ? status : "",
    targetMode: targetMode === "ALL_PAGES" || targetMode === "SELECTED_PAGES" ? targetMode : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: popupPageSizeOptions.includes(size as PopupsQueryState["pageSize"])
      ? (size as PopupsQueryState["pageSize"])
      : 20,
    sort: popupSortOptions.includes(sort as PopupsQueryState["sort"])
      ? (sort as PopupsQueryState["sort"])
      : "updatedAt",
    direction: direction === "asc" ? "asc" : "desc"
  };
}

export function serializePopupsQuery(state: PopupsQueryState): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.status) params.set("status", state.status);
  if (state.targetMode) params.set("targetMode", state.targetMode);
  params.set("page", String(state.page));
  params.set("pageSize", String(state.pageSize));
  params.set("sort", state.sort);
  params.set("direction", state.direction);
  return params.toString();
}
