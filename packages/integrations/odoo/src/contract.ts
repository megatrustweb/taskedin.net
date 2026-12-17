import type { OdooMapping, PrismaOdooTargetObject } from "@taskedin/shared-types-validation";

export type OdooTargetObject = "crm_lead" | "helpdesk_ticket";
export type OdooSyncStatus = "pending" | "success" | "failed" | "retrying";

export interface OdooFormSubmissionInput {
  id: string;
  idempotencyKey: string;
  fullName: string;
  companyName?: string | null;
  email: string;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  message: string;
  requestTypeLabel?: string | null;
}

export interface OdooSyncPayload {
  submission: OdooFormSubmissionInput;
  targetObject: OdooTargetObject;
  mapping: OdooMapping;
}

export { isOdooErrorCode, type OdooErrorCode } from "@taskedin/shared-types-validation";

export interface OdooSyncResult {
  status: OdooSyncStatus;
  targetObject: OdooTargetObject;
  externalRecordId?: string;
  retryable: boolean;
  uncertain?: boolean;
  retryAfterMs?: number;
  message?: string;
}

export interface OdooSyncService {
  syncServiceRequest(payload: OdooSyncPayload): Promise<OdooSyncResult>;
}

export function normalizeOdooTargetObject(value?: string | null): OdooTargetObject | undefined {
  switch (value?.toUpperCase()) {
    case "HELPDESK_TICKET":
      return "helpdesk_ticket";
    case "CRM_LEAD":
      return "crm_lead";
    default:
      return undefined;
  }
}

export function fromPrismaTargetObject(target: PrismaOdooTargetObject): OdooTargetObject {
  // Never route an unknown destination to CRM by default.
  if (target === "CRM_LEAD") return "crm_lead";
  if (target === "HELPDESK_TICKET") return "helpdesk_ticket";
  throw new Error("ODOO_UNSUPPORTED_TARGET");
}
