import {
  adminAuditDetailSchema,
  adminAuditSummarySchema,
  paginatedResponseSchema,
  type AdminAuditDetail,
  type AdminAuditSummary,
  type PaginatedResponse
} from "@taskedin/shared-types-validation";

export interface AuditTransport {
  get<Result>(path: string): Promise<Result>;
}

export interface AuditListInput {
  sortBy?: "createdAt" | "actor" | "action" | "entityType";
  sortDirection?: "asc" | "desc";
  actorId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: 10 | 20 | 50 | 100;
}

export interface AuditApi {
  listAudit(input: AuditListInput): Promise<PaginatedResponse<AdminAuditSummary>>;
  getAuditEvent(id: string): Promise<AdminAuditDetail>;
}

const auditListResponseSchema = paginatedResponseSchema(adminAuditSummarySchema);

function listAuditPath(input: AuditListInput) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return `/audit-logs?${params.toString()}`;
}

export function createAuditApi(transport: AuditTransport): AuditApi {
  return {
    async listAudit(input) {
      return auditListResponseSchema.parse(await transport.get<unknown>(listAuditPath(input)));
    },
    async getAuditEvent(id) {
      return adminAuditDetailSchema.parse(
        await transport.get<unknown>(`/audit-logs/${encodeURIComponent(id)}`)
      );
    }
  };
}
