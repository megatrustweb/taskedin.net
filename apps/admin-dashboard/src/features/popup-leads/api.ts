import type {
  PopupLeadRecord,
  PopupLeadsSearchInput,
  PopupLeadsSearchResponse,
  UpdatePopupLeadStatusInput
} from "./types";

export interface PopupLeadsTransport {
  get<Result>(path: string): Promise<Result>;
  post<Result>(path: string, body?: unknown): Promise<Result>;
  patch<Result>(path: string, body: unknown): Promise<Result>;
}

export interface PopupLeadsApi {
  search(input: PopupLeadsSearchInput): Promise<PopupLeadsSearchResponse>;
  get(id: string): Promise<PopupLeadRecord>;
  updateStatus(id: string, input: UpdatePopupLeadStatusInput): Promise<PopupLeadRecord>;
}

export function createPopupLeadsApi(transport: PopupLeadsTransport): PopupLeadsApi {
  const path = (id: string) => `/forms/popup-leads/${encodeURIComponent(id)}`;
  return {
    search: (input) => transport.post("/forms/popup-leads/search", input),
    get: (id) => transport.get(path(id)),
    updateStatus: (id, input) => transport.patch(`${path(id)}/status`, input)
  };
}
