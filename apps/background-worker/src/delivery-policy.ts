import { isOdooErrorCode, type OdooSyncResult } from "@taskedin/odoo";
import { odooLiveEnabled } from "@taskedin/shared-types-validation";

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

export interface RetryPolicy {
  maxAttempts?: number | null;
  backoffMs?: number | null;
}

export function loadWorkerRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env,
  policy: RetryPolicy = {}
) {
  const attempts = boundedInteger(env.ODOO_SYNC_MAX_ATTEMPTS, 10, 3);
  const delay = boundedInteger(env.ODOO_SYNC_BACKOFF_MS, 300_000, 30_000);
  return {
    maxAttempts: boundedInteger(String(policy.maxAttempts), 10, attempts),
    backoffMs: boundedInteger(String(policy.backoffMs), 300_000, delay)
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
  now: Date,
  policy?: RetryPolicy
): DeliveryOutcome {
  if (result.targetObject !== "crm_lead") return unknownOutcome();
  const id = result.externalRecordId;
  const live = odooLiveEnabled(env);
  const valid = live ? /^[1-9]\d{0,15}$/ : /^SIM-[1-9][0-9]{0,14}$/;
  if (
    id !== undefined &&
    (typeof id !== "string" || !valid.test(id) || (live && !Number.isSafeInteger(Number(id))))
  )
    return unknownOutcome();

  if (
    result.uncertain ||
    (id !== undefined && (result.status !== "success" || result.retryable || result.message)) ||
    result.message === "ODOO_VERIFICATION_FAILED" ||
    result.message === "ODOO_RECORD_NOT_FOUND" ||
    result.message === "ODOO_RECORD_MISMATCH"
  ) {
    return {
      ...unknownOutcome(),
      externalRecordId: id ?? null,
      lastError: isOdooErrorCode(result.message) ? result.message : "ODOO_OUTCOME_UNKNOWN"
    };
  }
  if (result.status === "success") {
    if (!id) return unknownOutcome();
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
    result.message === "ODOO_OUTCOME_UNKNOWN"
  )
    return unknownOutcome();

  const { maxAttempts, backoffMs } = loadWorkerRuntimeConfig(env, policy);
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
