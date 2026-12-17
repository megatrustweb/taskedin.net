export const auditPageSizes = [10, 20, 50, 100] as const;

export const auditSortFields = ["createdAt", "actor", "action", "entityType"] as const;
export interface AuditQueryState {
  sortBy?: (typeof auditSortFields)[number];
  sortDirection?: "asc" | "desc";
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  from: string;
  to: string;
  page: number;
  pageSize: (typeof auditPageSizes)[number];
  detail: string;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const datePattern = /^\d{4}-\d{2}-\d{2}$/u;
const bounded = (value: string | null, maximum = 120) => (value ?? "").trim().slice(0, maximum);

export function localDateBoundaryIso(value: string, boundary: "start" | "end") {
  if (!datePattern.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(
    year,
    month - 1,
    day,
    boundary === "start" ? 0 : 23,
    boundary === "start" ? 0 : 59,
    boundary === "start" ? 0 : 59,
    boundary === "start" ? 0 : 999
  );
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return undefined;
  }
  return date.toISOString();
}

export function parseAuditQuery(params: Pick<URLSearchParams, "get">): AuditQueryState {
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const actorId = params.get("actorId") ?? "";
  const detail = params.get("detail") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const sortBy = auditSortFields.find((field) => field === params.get("sortBy"));
  return {
    ...(sortBy
      ? {
          sortBy,
          sortDirection:
            params.get("sortDirection") === "asc" ? ("asc" as const) : ("desc" as const)
        }
      : {}),
    actorId: uuidPattern.test(actorId) ? actorId : "",
    action: bounded(params.get("action")),
    entityType: bounded(params.get("entityType")),
    entityId: bounded(params.get("entityId"), 160),
    from: datePattern.test(from) ? from : "",
    to: datePattern.test(to) ? to : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: auditPageSizes.includes(pageSize as AuditQueryState["pageSize"])
      ? (pageSize as AuditQueryState["pageSize"])
      : 20,
    detail: uuidPattern.test(detail) ? detail : ""
  };
}

export function serializeAuditQuery(state: AuditQueryState) {
  const params = new URLSearchParams();
  for (const key of [
    "actorId",
    "action",
    "entityType",
    "entityId",
    "from",
    "to",
    "sortBy",
    "sortDirection"
  ] as const) {
    if (state[key]) params.set(key, state[key]);
  }
  params.set("page", String(state.page));
  params.set("pageSize", String(state.pageSize));
  if (state.detail) params.set("detail", state.detail);
  return params.toString();
}
