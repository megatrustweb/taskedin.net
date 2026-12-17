import type { AdminDomainLabel } from "../../i18n/domain-labels";
import type { RequestStatus } from "../../lib/types";

export function requestStatusDomainLabel(status: RequestStatus): AdminDomainLabel {
  return `requestStatus.${status}`;
}

const odooStatuses = new Set(["PENDING", "SUCCESS", "FAILED", "RETRYING"]);

export function odooStatusDomainLabel(status: string): AdminDomainLabel | null {
  if (!odooStatuses.has(status)) return null;
  return `odooSyncStatus.${status}` as AdminDomainLabel;
}
