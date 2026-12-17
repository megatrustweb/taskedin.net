import type { OdooErrorCode, OdooSyncResult, OdooSyncService } from "./contract.ts";
import { mapServiceRequestToOdooFields } from "./mapping.ts";
import {
  createPath,
  createPoster,
  encodeBody,
  refreshPath,
  type OdooConnection
} from "./transport.ts";

const deliveryDeadlineMs = 8_000;
const maxRetryDelayMs = 24 * 60 * 60 * 1_000;

function failure(message: OdooErrorCode, uncertain = false): OdooSyncResult {
  return {
    status: "failed",
    targetObject: "crm_lead",
    message,
    retryable: false,
    ...(uncertain ? { uncertain: true } : {})
  };
}

function rateLimited(header?: string | null): OdooSyncResult {
  const result = failure("ODOO_RATE_LIMITED");
  if (!header) return { ...result, retryable: true };
  const ms = /^\d+$/.test(header)
    ? Number(header) * 1000
    : new Date(header).toUTCString() === header
      ? Math.max(0, Date.parse(header) - Date.now())
      : NaN;
  if (!Number.isSafeInteger(ms) || ms > maxRetryDelayMs) return result;
  return { ...result, retryable: true, retryAfterMs: ms };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validToken(value: unknown): value is string {
  return typeof value === "string" && value.length <= 8192 && /^[a-zA-Z0-9_.~+/-]+=*$/.test(value);
}

function classify(status: number, json: unknown, retryAfter?: string | null): OdooSyncResult {
  switch (status) {
    case 201: {
      if (!isRecord(json) || json.error || json.success === false || !isRecord(json.data)) break;
      const id = json.data.id;
      if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) break;
      return {
        status: "success",
        targetObject: "crm_lead",
        retryable: false,
        externalRecordId: String(id)
      };
    }
    case 401:
      return failure("ODOO_AUTH_FAILED");
    case 403:
      return failure("ODOO_FORBIDDEN");
    case 409:
      return failure("ODOO_CONFLICT", true);
    case 429:
      return rateLimited(retryAfter);
    default:
      if (status >= 400 && status < 500 && status !== 408) return failure("ODOO_REJECTED");
  }
  // An interrupted POST or a 5xx may follow a committed insert. Never resend on speculation.
  return failure("ODOO_OUTCOME_UNKNOWN", true);
}

export function createOdooService(connection: OdooConnection): OdooSyncService {
  const post = createPoster(connection);
  const { tokens } = connection;
  return {
    async syncServiceRequest(payload) {
      if (payload.targetObject !== "crm_lead") {
        return { ...failure("ODOO_UNSUPPORTED_TARGET"), targetObject: "helpdesk_ticket" };
      }
      const fields = mapServiceRequestToOdooFields(payload);
      const body = fields && encodeBody(fields);
      if (!body) return failure("ODOO_INVALID_PAYLOAD");
      const localKey = payload.submission.idempotencyKey;
      const controller = new AbortController();
      const { signal } = controller;
      let stage: "credentials" | "create" | "refresh" = "credentials";

      const deliver = async () => {
        const credentials = await tokens.read(signal);
        if (!validToken(credentials.accessToken) || !credentials.version)
          return failure("ODOO_AUTH_FAILED");
        stage = "create";
        const first = await post(signal, {
          path: createPath,
          accessToken: credentials.accessToken,
          body,
          localKey
        });
        if (first.status !== 401) return classify(first.status, first.json, first.retryAfter);

        stage = "refresh";
        await tokens.rotateIfCurrent(
          credentials.version,
          async (refreshToken) => {
            if (!validToken(refreshToken)) throw new Error("Invalid rotation input");
            const { status, json } = await post(signal, { path: refreshPath, refreshToken });
            if (
              status !== 200 ||
              !isRecord(json) ||
              json.error ||
              json.success === false ||
              !validToken(json.token) ||
              !validToken(json.refresh_token) ||
              json.token === credentials.accessToken ||
              json.refresh_token === refreshToken
            ) {
              throw new Error("Invalid rotation response");
            }
            return { accessToken: json.token, refreshToken: json.refresh_token };
          },
          signal
        );
        const updated = await tokens.read(signal);
        if (
          updated.version === credentials.version ||
          !updated.version ||
          !validToken(updated.accessToken) ||
          updated.accessToken === credentials.accessToken
        ) {
          return failure("ODOO_REFRESH_FAILED");
        }
        stage = "create";
        const second = await post(signal, {
          path: createPath,
          accessToken: updated.accessToken,
          body,
          localKey
        });
        return classify(second.status, second.json, second.retryAfter);
      };

      const deadline = setTimeout(() => controller.abort(), deliveryDeadlineMs);
      try {
        return await Promise.race([
          deliver(),
          new Promise<never>((_, reject) => {
            signal.addEventListener("abort", () => reject(), { once: true });
          })
        ]);
      } catch {
        if (stage === "credentials") return failure("ODOO_AUTH_FAILED");
        if (stage === "refresh") return failure("ODOO_REFRESH_FAILED");
        return failure("ODOO_OUTCOME_UNKNOWN", true);
      } finally {
        clearTimeout(deadline);
      }
    }
  };
}
