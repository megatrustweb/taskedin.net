import type {
  CheckPopupTargetConflictsInput,
  CreatePopupInput,
  DuplicatePopupInput,
  PopupCampaignDetail,
  PopupListResponse,
  PopupTargetConflict,
  PopupVersionInput,
  PopupTypeDefaults,
  UpdatePopupInput
} from "./types";

export interface PopupsTransport {
  get<Result>(path: string): Promise<Result>;
  post<Result>(path: string, body?: unknown): Promise<Result>;
  put<Result>(path: string, body: unknown): Promise<Result>;
  patch<Result>(path: string, body: unknown): Promise<Result>;
  delete<Result>(path: string, body?: unknown): Promise<Result>;
}

export interface PopupsApi {
  types(): Promise<{ items: PopupTypeDefaults[] }>;
  saveDefaults(
    kind: PopupTypeDefaults["kind"],
    input: { expectedVersion: number; defaults: CreatePopupInput }
  ): Promise<PopupTypeDefaults>;
  list(query?: string): Promise<PopupListResponse>;
  get(id: string): Promise<PopupCampaignDetail>;
  create(input: CreatePopupInput): Promise<PopupCampaignDetail>;
  update(id: string, input: UpdatePopupInput): Promise<PopupCampaignDetail>;
  duplicate(id: string, input: DuplicatePopupInput): Promise<PopupCampaignDetail>;
  activate(id: string, input: PopupVersionInput): Promise<PopupCampaignDetail>;
  deactivate(id: string, input: PopupVersionInput): Promise<PopupCampaignDetail>;
  archive(id: string, input: PopupVersionInput): Promise<PopupCampaignDetail>;
  resetDismissal(id: string, input: PopupVersionInput): Promise<PopupCampaignDetail>;
  checkTargetConflicts(
    input: CheckPopupTargetConflictsInput
  ): Promise<{ conflicts: PopupTargetConflict[] }>;
  remove(id: string, expectedVersion: number): Promise<{ deleted: true; id: string }>;
}

export function createPopupsApi(transport: PopupsTransport): PopupsApi {
  const path = (id: string, action?: string) => `/cms/popups/${id}${action ? `/${action}` : ""}`;
  return {
    types: () => transport.get("/cms/popups/types"),
    saveDefaults: (kind, input) => transport.put(path("types", kind), input),
    list: (query = "") => transport.get(`/cms/popups${query}`),
    get: (id) => transport.get(path(id)),
    create: (input) => transport.post("/cms/popups", input),
    update: (id, input) => transport.patch(path(id), input),
    duplicate: (id, input) => transport.post(path(id, "duplicate"), input),
    activate: (id, input) => transport.post(path(id, "activate"), input),
    deactivate: (id, input) => transport.post(path(id, "deactivate"), input),
    archive: (id, input) => transport.post(path(id, "archive"), input),
    resetDismissal: (id, input) => transport.post(path(id, "reset-dismissal"), input),
    checkTargetConflicts: (input) => transport.post("/cms/popups/check-target-conflicts", input),
    remove: (id, expectedVersion) =>
      transport.delete(`${path(id)}?expectedVersion=${expectedVersion}`)
  };
}
