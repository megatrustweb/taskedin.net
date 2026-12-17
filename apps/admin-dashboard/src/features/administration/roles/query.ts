import { permissionModules, type PermissionModuleKey } from "@taskedin/shared-types-validation";

export const rolePageSizes = [10, 20, 50, 100] as const;
export type RoleDialogState = "" | "create" | "view" | "edit" | "delete";

export interface RolesQueryState {
  search: string;
  kind: "SYSTEM" | "CUSTOM" | "";
  assignment: "ASSIGNED" | "UNASSIGNED" | "";
  module: PermissionModuleKey | "";
  page: number;
  pageSize: (typeof rolePageSizes)[number];
  dialog: RoleDialogState;
  id: string;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const moduleKeys = permissionModules.map(({ key }) => key);

function allowlisted<T extends string>(value: string | null, values: readonly T[]): T | "" {
  return values.includes(value as T) ? (value as T) : "";
}

export function parseRolesQuery(params: Pick<URLSearchParams, "get">): RolesQueryState {
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const requestedDialog = allowlisted(params.get("dialog"), [
    "create",
    "view",
    "edit",
    "delete"
  ] as const);
  const id = params.get("id") ?? "";
  const needsId = ["view", "edit", "delete"].includes(requestedDialog);
  const dialog = needsId && !uuidPattern.test(id) ? "" : requestedDialog;
  return {
    search: (params.get("search") ?? "").trim().slice(0, 120),
    kind: allowlisted(params.get("kind"), ["SYSTEM", "CUSTOM"] as const),
    assignment: allowlisted(params.get("assignment"), ["ASSIGNED", "UNASSIGNED"] as const),
    module: allowlisted(params.get("module"), moduleKeys),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: rolePageSizes.includes(pageSize as RolesQueryState["pageSize"])
      ? (pageSize as RolesQueryState["pageSize"])
      : 20,
    dialog,
    id: dialog === "view" || dialog === "edit" || dialog === "delete" ? id : ""
  };
}

export function serializeRolesQuery(state: RolesQueryState) {
  const params = new URLSearchParams();
  if (state.search) params.set("search", state.search.trim().slice(0, 120));
  if (state.kind) params.set("kind", state.kind);
  if (state.assignment) params.set("assignment", state.assignment);
  if (state.module) params.set("module", state.module);
  params.set("page", String(state.page));
  params.set("pageSize", String(state.pageSize));
  if (state.dialog) params.set("dialog", state.dialog);
  if (["view", "edit", "delete"].includes(state.dialog) && state.id) params.set("id", state.id);
  return params.toString();
}

export function rolesQueryWithoutDialog(state: RolesQueryState): RolesQueryState {
  return { ...state, dialog: "", id: "" };
}
