import type {
  OdooErrorCode,
  OdooSyncPayload,
  OdooSyncResult,
  OdooSyncService
} from "./contract.ts";
import { mapServiceRequestToOdooFields } from "./mapping.ts";
import { isRecord, readBackLead, reviewResult, validLeadId } from "./readback.ts";
import {
  createPath,
  createRequester,
  readPath,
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

function validToken(value: unknown): value is string {
  return typeof value === "string" && value.length <= 8192 && /^[a-zA-Z0-9_.~+/-]+=*$/.test(value);
}

function classify(status: number, json: unknown, retryAfter?: string | null): OdooSyncResult {
  switch (status) {
    case 201: {
      if (!isRecord(json) || json.error || json.success === false || !isRecord(json.data)) break;
      const id = json.data.id;
      if (!validLeadId(id)) break;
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

type Requester = ReturnType<typeof createRequester>;
type Action = { create: true } | { create: false; externalRecordId?: string | null };

async function execute(
  connection: OdooConnection,
  send: Requester,
  payload: OdooSyncPayload,
  action: Action
): Promise<OdooSyncResult> {
  if (payload.targetObject !== "crm_lead")
    return { ...failure("ODOO_UNSUPPORTED_TARGET"), targetObject: "helpdesk_ticket" };
  let knownId = action.create ? undefined : (action.externalRecordId ?? undefined);
  if (
    knownId !== undefined &&
    (typeof knownId !== "string" ||
      !/^[1-9]\d{0,15}$/.test(knownId) ||
      !validLeadId(Number(knownId)))
  )
    return failure("ODOO_INVALID_PAYLOAD");
  const fields = mapServiceRequestToOdooFields(payload);
  if (!fields)
    return action.create
      ? failure("ODOO_INVALID_PAYLOAD")
      : reviewResult("ODOO_VERIFICATION_FAILED", knownId);

  const { tokens, database } = connection;
  const controller = new AbortController();
  const { signal } = controller;
  let stage: "credentials" | "create" | "refresh" = "credentials";
  const deliver = async () => {
    const credentials = await tokens.read(signal);
    if (!validToken(credentials.accessToken) || !credentials.version)
      return action.create
        ? failure("ODOO_AUTH_FAILED")
        : reviewResult("ODOO_VERIFICATION_FAILED", knownId);

    let accessToken = credentials.accessToken;
    let rotated = false;
    const authorized = async (request: (token: string) => ReturnType<Requester>) => {
      const first = await request(accessToken);
      if (first.status !== 401 || rotated) return first;
      stage = "refresh";
      rotated = true;
      await tokens.rotateIfCurrent(
        credentials.version,
        async (refreshToken) => {
          if (!validToken(refreshToken)) throw new Error("Invalid rotation input");
          const { status, json } = await send(signal, { path: refreshPath, refreshToken });
          if (
            status !== 200 ||
            !isRecord(json) ||
            json.error ||
            json.success === false ||
            !validToken(json.token) ||
            !validToken(json.refresh_token) ||
            json.token === credentials.accessToken ||
            json.refresh_token === refreshToken
          )
            throw new Error("Invalid rotation response");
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
      )
        throw new Error("Invalid token version");
      accessToken = updated.accessToken;
      return request(accessToken);
    };

    if (action.create) {
      // Odoo stores the description as HTML. Keep notes and role labels as text
      // even when they contain markup or an entity-looking sequence.
      const description = fields.description
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      const body = encodeBody({ ...fields, description });
      if (!body) return failure("ODOO_INVALID_PAYLOAD");
      const localKey = payload.submission.idempotencyKey;
      const response = await authorized((token) => {
        stage = "create";
        return send(signal, { path: createPath, accessToken: token, body, localKey });
      });
      const receipt = classify(response.status, response.json, response.retryAfter);
      if (receipt.status !== "success" || !receipt.externalRecordId) return receipt;
      knownId = receipt.externalRecordId;
      if (
        isRecord(response.json) &&
        "database" in response.json &&
        response.json.database !== database
      )
        return reviewResult("ODOO_VERIFICATION_FAILED", knownId);
    }

    return readBackLead(
      database,
      fields,
      async (page) => {
        const result = await authorized((token) =>
          send(signal, { path: readPath, accessToken: token, page })
        );
        return result.status === 200 ? result.json : undefined;
      },
      knownId
    );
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
    if (!action.create || knownId) return reviewResult("ODOO_VERIFICATION_FAILED", knownId);
    if (stage === "credentials") return failure("ODOO_AUTH_FAILED");
    if (stage === "refresh") return failure("ODOO_REFRESH_FAILED");
    return failure("ODOO_OUTCOME_UNKNOWN", true);
  } finally {
    clearTimeout(deadline);
  }
}

export function createOdooService(connection: OdooConnection): OdooSyncService {
  const send = createRequester(connection);
  return {
    syncServiceRequest: (payload) => execute(connection, send, payload, { create: true })
  };
}

// An operator can reconcile a persisted receipt or recover by submission reference.
// This path never invokes leads_create, including on a failed/empty read.
export async function verifyOdooLead(
  connection: OdooConnection,
  payload: OdooSyncPayload,
  externalRecordId?: string | null
): Promise<OdooSyncResult> {
  return execute(connection, createRequester(connection), payload, {
    create: false,
    externalRecordId
  });
}
