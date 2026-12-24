import type { OdooSyncResult } from "./contract.ts";
import type { mapServiceRequestToOdooFields } from "./mapping.ts";
import { maxPages, pageSize } from "./transport.ts";

type ExpectedLead = NonNullable<ReturnType<typeof mapServiceRequestToOdooFields>>;
type LeadRecord = Record<string, unknown>;
type ReviewReason = "ODOO_VERIFICATION_FAILED" | "ODOO_RECORD_MISMATCH" | "ODOO_RECORD_NOT_FOUND";

export function reviewResult(message: ReviewReason, externalRecordId?: string): OdooSyncResult {
  return {
    status: "failed",
    targetObject: "crm_lead",
    message,
    retryable: false,
    uncertain: true,
    ...(externalRecordId ? { externalRecordId } : {})
  };
}

export function validLeadId(id: unknown): id is number {
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0;
}

export function isRecord(value: unknown): value is LeadRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalized(value: string) {
  return value.normalize("NFC").replace(/\s+/gu, " ").trim();
}

const entities = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "]
]);

// Compare text only. Never render or execute provider markup. Unknown markup
// remains visible to the comparison and fails closed instead of hiding a mismatch.
function descriptionText(value: string) {
  const text = value
    .replace(/<\/?(?:p|br|div|li|ul|ol|pre|blockquote)\b[^<>]{0,1024}>/gi, " ")
    .replace(/<\/?(?:span|b|i|u|strong|em|a)\b[^<>]{0,1024}>/gi, "")
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi, (raw, code: string) => {
      if (code[0] !== "#") return entities.get(code.toLowerCase()) ?? raw;
      const hex = code[1]?.toLowerCase() === "x";
      const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : raw;
    });
  return normalized(text);
}

function fieldsMatch(row: LeadRecord, expected: ExpectedLead, description: string) {
  if (description !== normalized(expected.description)) return false;
  for (const [key, sent] of Object.entries(expected)) {
    if (key === "description") continue;
    const received = key === "mobile" ? (row.mobile ?? row.phone) : row[key];
    if (typeof received !== "string") return false;
    if (key === "mobile" || key === "phone") {
      const digits = (value: string) => value.replace(/[\s().-]/gu, "");
      if (!digits(sent) || digits(sent) !== digits(received)) return false;
    } else if (normalized(received) !== normalized(sent)) return false;
  }
  return true;
}

function readEnvelope(json: unknown, database: string, page: number) {
  if (
    !isRecord(json) ||
    json.error ||
    json.success !== true ||
    json.database !== database ||
    !Array.isArray(json.data) ||
    json.data.length > pageSize ||
    !isRecord(json.pagination)
  )
    return;
  const meta = json.pagination;
  const total = meta.total_pages;
  if (
    meta.page !== page ||
    meta.page_size !== pageSize ||
    typeof total !== "number" ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    (total < page && !(total === 0 && page === 1 && json.data.length === 0))
  )
    return;
  return { rows: json.data as unknown[], total };
}

export async function readBackLead(
  database: string,
  expected: ExpectedLead,
  getPage: (page: number) => Promise<unknown>,
  knownId?: string
): Promise<OdooSyncResult> {
  const unavailable = reviewResult("ODOO_VERIFICATION_FAILED", knownId);
  const mismatch = reviewResult("ODOO_RECORD_MISMATCH", knownId);
  const reference = expected.description.slice(expected.description.lastIndexOf("\n") + 1);
  let matched: string | undefined;
  let totalPages: number | undefined;
  const seen = new Set<number>();
  for (let page = 1; page <= maxPages; page++) {
    const result = readEnvelope(await getPage(page), database, page);
    if (!result || (totalPages !== undefined && totalPages !== result.total)) return unavailable;
    totalPages = result.total;
    for (const row of result.rows) {
      if (!isRecord(row) || !validLeadId(row.id) || seen.has(row.id)) return unavailable;
      seen.add(row.id);
      const id = String(row.id);
      const description =
        typeof row.description === "string" ? descriptionText(row.description) : "";
      if (id !== knownId && !description.endsWith(reference)) continue;
      if (matched || (knownId && knownId !== id) || !fieldsMatch(row, expected, description))
        return mismatch;
      matched = id;
    }
    // The receipt pins one record. Without it we need a unique reference across
    // the whole result set, including later pages, before recovering a lost reply.
    if ((knownId && matched) || page >= totalPages) {
      return matched
        ? {
            status: "success",
            targetObject: "crm_lead",
            retryable: false,
            externalRecordId: matched
          }
        : reviewResult("ODOO_RECORD_NOT_FOUND", knownId);
    }
  }
  return unavailable;
}
