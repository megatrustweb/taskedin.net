import { isoCountryCodes } from "./iso-country-values.ts";
import type { PopupLeadFields, PopupLeadReceipt } from "./popup-lead.ts";
import type { PublicPricingQuoteInput, PublicServiceRequestInput } from "./phase-4b.ts";

const emailPattern =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+.-]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;
const phonePattern = /^[0-9+().\- ]+$/;
const uuidPattern =
  /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000)$/;
const isoDateSource =
  "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
const isoTimeSource = "(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?";
const offsetDateTimePattern = new RegExp(
  `^${isoDateSource}T(?:${isoTimeSource}(?:Z|([+-]\\d{2}:\\d{2})))$`
);
const countryCodeSet = new Set<string>(isoCountryCodes);

export const popupLeadFieldNames = [
  "firstName",
  "lastName",
  "phone",
  "email",
  "companyName",
  "role"
] as const satisfies readonly (keyof PopupLeadFields)[];

type PopupLeadFieldName = (typeof popupLeadFieldNames)[number];

export type PublicFormParseResult<T, K extends PropertyKey = keyof T> =
  | { success: true; data: T }
  | { success: false; invalidFields: K[] };

function plainRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function hasOnlyKeys(record: Record<string, unknown>, keys: readonly string[]) {
  const allowed = new Set(keys);
  return Object.keys(record).every((key) => allowed.has(key));
}

function hasOwn(record: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function containsUnsafePlainTextCharacter(value: string) {
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (
      character === "<" ||
      character === ">" ||
      codePoint <= 0x1f ||
      (codePoint >= 0x7f && codePoint <= 0x9f)
    ) {
      return true;
    }
  }
  return false;
}

function boundedString(value: unknown, minimum: number, maximum: number) {
  return typeof value === "string" && value.length >= minimum && value.length <= maximum;
}

function safeTrimmedPlainText(value: unknown, minimum: number, maximum: number) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return boundedString(trimmed, minimum, maximum) && !containsUnsafePlainTextCharacter(trimmed)
    ? trimmed
    : null;
}

export function parsePopupLeadFields(
  input: unknown
): PublicFormParseResult<PopupLeadFields, PopupLeadFieldName> {
  const record = plainRecord(input);
  if (!record || !hasOnlyKeys(record, popupLeadFieldNames)) {
    return { success: false, invalidFields: [...popupLeadFieldNames] };
  }

  const data = {
    firstName: safeTrimmedPlainText(record.firstName, 2, 80),
    lastName: safeTrimmedPlainText(record.lastName, 2, 80),
    phone: typeof record.phone === "string" ? record.phone.trim() : null,
    email: typeof record.email === "string" ? record.email.trim() : null,
    companyName: safeTrimmedPlainText(record.companyName, 2, 160),
    role: safeTrimmedPlainText(record.role, 2, 160)
  };
  const invalidFields = popupLeadFieldNames.filter((field) => {
    const value = data[field];
    if (value === null) return true;
    if (field === "phone")
      return value.length < 7 || value.length > 30 || !phonePattern.test(value);
    if (field === "email") {
      return (
        value.length > 220 || containsUnsafePlainTextCharacter(value) || !emailPattern.test(value)
      );
    }
    return false;
  });

  return invalidFields.length > 0
    ? { success: false, invalidFields }
    : { success: true, data: data as PopupLeadFields };
}

export function parsePublicServiceRequest(
  input: unknown
): PublicFormParseResult<PublicServiceRequestInput> {
  const record = plainRecord(input);
  const invalidFields: (keyof PublicServiceRequestInput)[] = [];
  if (!record) {
    return {
      success: false,
      invalidFields: ["country", "email", "fullName", "message", "requestTypeId"]
    };
  }

  if (!boundedString(record.fullName, 2, 160)) invalidFields.push("fullName");
  if (record.companyName !== undefined && !boundedString(record.companyName, 0, 160)) {
    invalidFields.push("companyName");
  }
  if (
    !boundedString(record.email, 0, 220) ||
    (typeof record.email === "string" && !emailPattern.test(record.email))
  ) {
    invalidFields.push("email");
  }
  if (record.phone !== undefined && !boundedString(record.phone, 0, 80)) {
    invalidFields.push("phone");
  }
  if (typeof record.country !== "string" || !countryCodeSet.has(record.country)) {
    invalidFields.push("country");
  }
  if (record.city !== undefined && !boundedString(record.city, 0, 100)) {
    invalidFields.push("city");
  }
  if (typeof record.requestTypeId !== "string" || !uuidPattern.test(record.requestTypeId)) {
    invalidFields.push("requestTypeId");
  }
  if (!boundedString(record.message, 20, 4_000)) invalidFields.push("message");
  if (
    record.attachmentMediaIds !== undefined &&
    (!Array.isArray(record.attachmentMediaIds) ||
      record.attachmentMediaIds.length > 3 ||
      Array.from(record.attachmentMediaIds).some(
        (id) => typeof id !== "string" || !uuidPattern.test(id)
      ))
  ) {
    invalidFields.push("attachmentMediaIds");
  }
  if (record.captchaToken !== undefined && !boundedString(record.captchaToken, 0, 2_000)) {
    invalidFields.push("captchaToken");
  }
  if (invalidFields.length > 0) return { success: false, invalidFields };

  return {
    success: true,
    data: {
      fullName: record.fullName as string,
      ...(hasOwn(record, "companyName")
        ? { companyName: record.companyName as string | undefined }
        : {}),
      email: record.email as string,
      ...(hasOwn(record, "phone") ? { phone: record.phone as string | undefined } : {}),
      country: record.country as PublicServiceRequestInput["country"],
      ...(hasOwn(record, "city") ? { city: record.city as string | undefined } : {}),
      requestTypeId: record.requestTypeId as string,
      message: record.message as string,
      ...(hasOwn(record, "attachmentMediaIds")
        ? { attachmentMediaIds: record.attachmentMediaIds as string[] | undefined }
        : {}),
      ...(hasOwn(record, "captchaToken")
        ? { captchaToken: record.captchaToken as string | undefined }
        : {})
    }
  };
}

export function validQuotePhone(value: string) {
  if (value.length < 7 || value.length > 80 || !/^\+?[0-9().\- ]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 18;
}

const quoteFields = [
  "fullName",
  "companyName",
  "country",
  "email",
  "phone",
  "pricingPlanId",
  "teamSize",
  "pricingModuleIds",
  "message",
  "idempotencyKey",
  "captchaToken"
] as const satisfies readonly (keyof PublicPricingQuoteInput)[];

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parsePublicPricingQuote(
  input: unknown
): PublicFormParseResult<PublicPricingQuoteInput> {
  const record = plainRecord(input);
  if (!record || !hasOnlyKeys(record, quoteFields)) {
    return { success: false, invalidFields: [...quoteFields] };
  }
  const invalidFields: (keyof PublicPricingQuoteInput)[] = [];
  const fullName = trimmed(record.fullName);
  const companyName = trimmed(record.companyName);
  const email = trimmed(record.email);
  const phone = trimmed(record.phone);
  const pricingPlanId = trimmed(record.pricingPlanId);
  const moduleIds = record.pricingModuleIds;
  const teamSize = record.teamSize;
  const pricingModuleIds =
    Array.isArray(moduleIds) && moduleIds.length <= 100
      ? Array.from(moduleIds, trimmed)
      : undefined;
  if (!boundedString(fullName, 2, 160)) invalidFields.push("fullName");
  if (!boundedString(companyName, 2, 160)) invalidFields.push("companyName");
  if (!boundedString(email, 1, 220) || !emailPattern.test(email)) invalidFields.push("email");
  if (!validQuotePhone(phone)) invalidFields.push("phone");
  if (typeof record.country !== "string" || !countryCodeSet.has(record.country))
    invalidFields.push("country");
  if (!boundedString(pricingPlanId, 1, 128)) invalidFields.push("pricingPlanId");
  if (
    typeof teamSize !== "number" ||
    !Number.isInteger(teamSize) ||
    teamSize < 1 ||
    teamSize > 10_000_000
  ) {
    invalidFields.push("teamSize");
  }
  if (
    moduleIds !== undefined &&
    (!pricingModuleIds ||
      pricingModuleIds.some((id) => !boundedString(id, 1, 128)) ||
      new Set(pricingModuleIds).size !== pricingModuleIds.length)
  ) {
    invalidFields.push("pricingModuleIds");
  }
  if (record.message !== undefined && !boundedString(record.message, 0, 4000))
    invalidFields.push("message");
  if (record.captchaToken !== undefined && !boundedString(record.captchaToken, 0, 2000))
    invalidFields.push("captchaToken");
  if (
    typeof record.idempotencyKey !== "string" ||
    !uuidPattern.test(record.idempotencyKey) ||
    record.idempotencyKey[14] !== "4"
  )
    invalidFields.push("idempotencyKey");
  if (invalidFields.length > 0) return { success: false, invalidFields };
  return {
    success: true,
    data: {
      fullName,
      companyName,
      email,
      phone,
      pricingPlanId,
      teamSize: teamSize as number,
      country: record.country as PublicPricingQuoteInput["country"],
      idempotencyKey: record.idempotencyKey as string,
      ...(pricingModuleIds ? { pricingModuleIds } : {}),
      ...(typeof record.message === "string" ? { message: record.message } : {}),
      ...(typeof record.captchaToken === "string" ? { captchaToken: record.captchaToken } : {})
    }
  };
}

export function parsePopupLeadReceipt(input: unknown): PopupLeadReceipt | null {
  const record = plainRecord(input);
  if (
    !record ||
    !hasOnlyKeys(record, ["createdAt", "id", "status"]) ||
    typeof record.id !== "string" ||
    !uuidPattern.test(record.id) ||
    (record.status !== "NEW" && record.status !== "IN_PROGRESS" && record.status !== "RESOLVED") ||
    typeof record.createdAt !== "string" ||
    !offsetDateTimePattern.test(record.createdAt)
  ) {
    return null;
  }
  return {
    createdAt: record.createdAt,
    id: record.id,
    status: record.status
  };
}
