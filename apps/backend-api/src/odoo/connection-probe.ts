import { approvedTarget, odooTransport } from "@taskedin/database/odoo-connection";
import {
  knownLeadFields,
  odooToken,
  type OdooCredentials,
  type ConnectionCheck,
  type OdooMapping
} from "@taskedin/shared-types-validation";

type Json = Record<string, unknown>;
const object = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
class CheckFailed extends Error {
  constructor(readonly code: ConnectionCheck) {
    super(code);
  }
}

async function boundedJson(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new CheckFailed("RESPONSE");
  try {
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) throw new Error();
      chunks.push(value);
    }
    const json: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!object(json) || json.error || json.success === false) throw new Error();
    return json;
  } catch {
    throw new CheckFailed("RESPONSE");
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

export function requiredFields(mapping: OdooMapping) {
  return [
    "name",
    "type",
    "contact_name",
    "email_from",
    "description",
    mapping.phoneField,
    ...(mapping.includeCity ? ["city"] : []),
    ...(mapping.includeCompany ? ["partner_name"] : [])
  ];
}

function fieldNames(meta: Json) {
  const root = meta.data ?? meta;
  const models = object(root) ? (root.models ?? root) : root;
  if (Array.isArray(models) && models.some((v) => object(v) && ("code" in v || "operation" in v))) {
    const permissions = models.filter(object).filter((v) => v.model === "crm.lead");
    if (permissions.some((v) => v.success === false || v.enabled === false || v.allowed === false))
      return [];
    const fields = (operation: "create" | "read") => {
      const matches = permissions.filter((v) => v.code === "leads_" + operation);
      const row = matches[0];
      return matches.length === 1 && row && row.operation === operation && Array.isArray(row.fields)
        ? row.fields
        : [];
    };
    const create = fields("create");
    const read = fields("read");
    return knownLeadFields.filter((k) => create.includes(k) && read.includes(k));
  }
  const lead = Array.isArray(models)
    ? models.find((v) => object(v) && v.model === "crm.lead")
    : object(models)
      ? models["crm.lead"]
      : null;
  if (!object(lead)) return [];
  const actions = lead.operations ?? lead.allowed_operations;
  const canCreate = Array.isArray(actions)
    ? actions.includes("create")
    : object(actions)
      ? actions.create === true
      : actions === undefined && lead.create === true;
  const canRead = Array.isArray(actions)
    ? actions.includes("read")
    : object(actions)
      ? actions.read === true
      : actions === undefined && lead.read === true;
  if (lead.create === false || lead.read === false || !canCreate || !canRead) return [];
  const fields = lead.allowed_fields ?? lead.fields;
  const keys = Array.isArray(fields)
    ? fields.map((item) => (object(item) ? item.name : item))
    : object(fields)
      ? Object.keys(fields)
      : [];
  return knownLeadFields.filter((k) => keys.includes(k));
}

export async function probeConnection(
  config: OdooCredentials,
  mapping: OdooMapping,
  login: boolean | "refresh" = false,
  transport: typeof fetch = odooTransport(config)
) {
  const signal = AbortSignal.timeout(8000);
  const next = { ...config };
  async function request(path: "auth/me" | "meta/models" | "auth/login" | "auth/refresh") {
    if (!approvedTarget(config, process.env)) throw new CheckFailed("DENIED");
    const signIn = path === "auth/login" || path === "auth/refresh";
    const headers = new Headers({ Accept: "application/json", "X-Odoo-Database": config.database });
    if (!signIn) headers.set("Authorization", "Bearer " + next.accessToken);
    else headers.set("Content-Type", "application/json");
    const url = config.origin + "/mega/v1/" + path;
    const res = await transport(url, {
      headers,
      method: signIn ? "POST" : "GET",
      signal,
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      body:
        path === "auth/refresh"
          ? JSON.stringify({ database: config.database, refresh_token: config.refreshToken })
          : signIn
            ? JSON.stringify({
                login: config.login,
                password: config.accountPassword,
                app_key: config.appKey,
                database: config.database
              })
            : undefined
    });
    if (
      (res.status !== 200 && !(path === "auth/login" && res.status === 201)) ||
      res.redirected ||
      (res.url && res.url !== url) ||
      !/^application\/json\b/i.test(res.headers.get("content-type") ?? "")
    ) {
      void res.body?.cancel().catch(() => undefined);
      throw new CheckFailed(
        res.status === 401 ? "AUTH" : res.status === 403 ? "DENIED" : "RESPONSE"
      );
    }
    const result = await boundedJson(res);
    for (const part of [result, result.data, result.user]) {
      if (
        object(part) &&
        (part.success === false ||
          part.error ||
          (part.database !== undefined && part.database !== config.database))
      )
        throw new CheckFailed("RESPONSE");
    }
    return result;
  }
  let checkCode: ConnectionCheck = "UNAVAILABLE";
  let fields: string[] = [];
  try {
    if (login) {
      if (login === "refresh" ? !config.refreshToken : !config.login) throw new CheckFailed("AUTH");
      const session = await request(login === "refresh" ? "auth/refresh" : "auth/login");
      const access = odooToken.safeParse(session.token);
      const renew = odooToken.safeParse(session.refresh_token);
      if (
        !access.success ||
        !renew.success ||
        (login === "refresh" &&
          (renew.data === config.refreshToken || access.data === config.accessToken))
      )
        throw new CheckFailed("RESPONSE");
      next.accessToken = access.data;
      next.refreshToken = renew.data;
    }
    if (!next.accessToken) throw new CheckFailed("AUTH");
    const who = await request("auth/me");
    const identity = who.user ?? who.data ?? who;
    if (!object(identity)) throw new CheckFailed("RESPONSE");
    const id = identity.uid ?? identity.user_id ?? identity.id;
    if (
      !Number.isSafeInteger(id) ||
      Number(id) < 1 ||
      (config.login && identity.login !== undefined && identity.login !== config.login) ||
      (identity.database !== undefined && identity.database !== config.database)
    )
      throw new CheckFailed("RESPONSE");
    fields = fieldNames(await request("meta/models"));
    checkCode = requiredFields(mapping).every((key) => fields.includes(key)) ? "READY" : "FIELDS";
  } catch (err) {
    if (err instanceof CheckFailed) checkCode = err.code;
  }
  return { checkCode, fields, config: next };
}
