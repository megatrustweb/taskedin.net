import { isOdooErrorCode, type OdooSyncResult } from "@taskedin/odoo";

export interface DeliveryOutcome {
  status: "FAILED" | "RETRYING" | "SUCCESS";
  retryAt: Date | null;
  externalRecordId: string | null;
  needsReview: boolean;
  lastError: string | null;
}

function boundedInteger(input: string | undefined, ceiling: number, fallback: number) {
  const value = Number(input);
  return Number.isInteger(value) && value > 0 && value <= ceiling ? value : fallback;
}

export function loadWorkerRuntimeConfig(env: NodeJS.ProcessEnv = process.env) {
  return {
    maxAttempts: boundedInteger(env.ODOO_SYNC_MAX_ATTEMPTS, 10, 3),
    backoffMs: boundedInteger(env.ODOO_SYNC_BACKOFF_MS, 300_000, 30_000)
  };
}

export function unknownOutcome(): DeliveryOutcome {
  return {
    status: "FAILED",
    needsReview: true,
    lastError: "ODOO_OUTCOME_UNKNOWN",
    retryAt: null,
    externalRecordId: null
  };
}

export function deliveryOutcome(
  result: OdooSyncResult,
  attempt: number,
  env: NodeJS.ProcessEnv,
  now: Date
): DeliveryOutcome {
  if (result.targetObject !== "crm_lead" || result.uncertain) return unknownOutcome();
  if (result.status === "success") {
    const id = result.externalRecordId;
    if (typeof id !== "string" || !/^SIM-[1-9][0-9]{0,14}$/.test(id)) return unknownOutcome();
    return {
      status: "SUCCESS",
      needsReview: false,
      externalRecordId: id,
      lastError: null,
      retryAt: null
    };
  }
  if (
    result.status !== "failed" ||
    !isOdooErrorCode(result.message) ||
    result.message === "ODOO_OUTCOME_UNKNOWN" ||
    result.externalRecordId !== undefined
  )
    return unknownOutcome();

  const { maxAttempts, backoffMs } = loadWorkerRuntimeConfig(env);
  const retryAfter = result.retryAfterMs ?? 0;
  const needsReview =
    result.message === "ODOO_CONFLICT" ||
    !Number.isSafeInteger(retryAfter) ||
    retryAfter < 0 ||
    retryAfter > 86_400_000;
  let retryAt: Date | null = null;
  if (!needsReview && result.retryable && attempt < maxAttempts) {
    const delay = Math.min(3_600_000, backoffMs * 2 ** (attempt - 1));
    const jitter = Math.floor(Math.random() * delay * 0.2);
    retryAt = new Date(now.getTime() + Math.max(delay + jitter, retryAfter));
  }
  return {
    status: retryAt ? "RETRYING" : "FAILED",
    needsReview,
    lastError: result.message,
    retryAt,
    externalRecordId: null
  };
}
