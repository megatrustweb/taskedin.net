import type { StaffStatus } from "@taskedin/shared-types-validation";

export const staffPageSizes = [10, 20, 50, 100] as const;
export const staffSortFields = [
  "displayName",
  "email",
  "status",
  "lastLoginAt",
  "createdAt",
  "updatedAt"
] as const;

export type StaffRoleKind = "SYSTEM" | "CUSTOM";
export type StaffLastLogin = "HAS_LOGIN" | "NEVER_LOGGED_IN";
export type StaffSortField = (typeof staffSortFields)[number];
export type StaffDialogState = "" | "create" | "edit";

export interface StaffQueryState {
  search: string;
  status: StaffStatus | "";
  roleId: string;
  roleKind: StaffRoleKind | "";
  lastLogin: StaffLastLogin | "";
  createdFrom: string;
  createdTo: string;
  sortBy: StaffSortField;
  sortDirection: "asc" | "desc";
  page: number;
  pageSize: (typeof staffPageSizes)[number];
  dialog: StaffDialogState;
  id: string;
}

const statuses = ["ACTIVE", "DISABLED", "ARCHIVED"] as const;
const roleKinds = ["SYSTEM", "CUSTOM"] as const;
const loginStates = ["HAS_LOGIN", "NEVER_LOGGED_IN"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const datePattern = /^\d{4}-\d{2}-\d{2}$/u;

function allowlisted<T extends string>(value: string | null, values: readonly T[]): T | "" {
  return values.includes(value as T) ? (value as T) : "";
}

export function parseStaffQuery(params: Pick<URLSearchParams, "get">): StaffQueryState {
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const sortBy = params.get("sortBy");
  const requestedDialog = allowlisted(params.get("dialog"), ["create", "edit"] as const);
  const id = params.get("id") ?? "";
  const hasValidEditId = uuidPattern.test(id);
  const dialog = requestedDialog === "edit" && !hasValidEditId ? "" : requestedDialog;
  return {
    search: (params.get("search") ?? "").trim().slice(0, 120),
    status: allowlisted(params.get("status"), statuses),
    roleId: uuidPattern.test(params.get("roleId") ?? "") ? (params.get("roleId") as string) : "",
    roleKind: allowlisted(params.get("roleKind"), roleKinds),
    lastLogin: allowlisted(params.get("lastLogin"), loginStates),
    createdFrom: datePattern.test(params.get("createdFrom") ?? "")
      ? (params.get("createdFrom") as string)
      : "",
    createdTo: datePattern.test(params.get("createdTo") ?? "")
      ? (params.get("createdTo") as string)
      : "",
    sortBy: staffSortFields.includes(sortBy as StaffSortField)
      ? (sortBy as StaffSortField)
      : "createdAt",
    sortDirection: params.get("sortDirection") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: staffPageSizes.includes(pageSize as StaffQueryState["pageSize"])
      ? (pageSize as StaffQueryState["pageSize"])
      : 20,
    dialog,
    id: dialog === "edit" && hasValidEditId ? id : ""
  };
}

export function serializeStaffQuery(state: StaffQueryState): string {
  const params = new URLSearchParams();
  if (state.search) params.set("search", state.search.trim().slice(0, 120));
  if (state.status) params.set("status", state.status);
  if (state.roleId) params.set("roleId", state.roleId);
  if (state.roleKind) params.set("roleKind", state.roleKind);
  if (state.lastLogin) params.set("lastLogin", state.lastLogin);
  if (state.createdFrom) params.set("createdFrom", state.createdFrom);
  if (state.createdTo) params.set("createdTo", state.createdTo);
  params.set("sortBy", state.sortBy);
  params.set("sortDirection", state.sortDirection);
  params.set("page", String(state.page));
  params.set("pageSize", String(state.pageSize));
  if (state.dialog) params.set("dialog", state.dialog);
  if (state.dialog === "edit" && state.id) params.set("id", state.id);
  return params.toString();
}

export function staffQueryWithoutDialog(state: StaffQueryState): StaffQueryState {
  return { ...state, dialog: "", id: "" };
}
