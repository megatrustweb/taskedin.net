import type { PopupLeadDirection, PopupLeadSort, PopupLeadStatus } from "./types";

export const popupLeadPageSizes = [10, 20, 50, 100, 200] as const;
const popupLeadStatuses = ["NEW", "IN_PROGRESS", "RESOLVED"] as const;
const popupLeadSorts = ["createdAt", "updatedAt"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PopupLeadsQueryState {
  status: PopupLeadStatus | "";
  popupCampaignId: string;
  page: number;
  pageSize: (typeof popupLeadPageSizes)[number];
  sort: PopupLeadSort;
  direction: PopupLeadDirection;
}

export function parsePopupLeadsQuery(params: Pick<URLSearchParams, "get">): PopupLeadsQueryState {
  const status = params.get("status");
  const popupCampaignId = params.get("popupCampaignId") ?? "";
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const sort = params.get("sort");
  return {
    status: popupLeadStatuses.includes(status as PopupLeadStatus)
      ? (status as PopupLeadStatus)
      : "",
    popupCampaignId: uuidPattern.test(popupCampaignId) ? popupCampaignId : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: popupLeadPageSizes.includes(pageSize as PopupLeadsQueryState["pageSize"])
      ? (pageSize as PopupLeadsQueryState["pageSize"])
      : 20,
    sort: popupLeadSorts.includes(sort as PopupLeadSort) ? (sort as PopupLeadSort) : "createdAt",
    direction: params.get("direction") === "asc" ? "asc" : "desc"
  };
}

export function serializePopupLeadsQuery(state: PopupLeadsQueryState): string {
  const params = new URLSearchParams();
  if (state.status) params.set("status", state.status);
  if (uuidPattern.test(state.popupCampaignId)) {
    params.set("popupCampaignId", state.popupCampaignId);
  }
  params.set("page", String(state.page));
  params.set("pageSize", String(state.pageSize));
  params.set("sort", state.sort);
  params.set("direction", state.direction);
  return params.toString();
}
