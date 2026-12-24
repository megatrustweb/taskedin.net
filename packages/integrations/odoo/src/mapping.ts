import { createHash } from "node:crypto";
import {
  odooMappingSchema,
  odooSyncJobPayloadSchema,
  publicServiceRequestSchema
} from "@taskedin/shared-types-validation";
import type { OdooSyncPayload } from "./contract.ts";

const contact = publicServiceRequestSchema
  .pick({
    companyName: true,
    email: true,
    city: true,
    phone: true,
    country: true
  })
  .partial({ country: true });

// Use the persisted, server-issued identity. Visitor idempotency keys and contact
// fields must never become provider-visible tracking identifiers.
export function odooSubmissionReference(submissionId: string) {
  return (
    "TSK-" +
    createHash("sha256")
      .update("crm_lead:" + submissionId)
      .digest("hex")
      .slice(0, 32)
  );
}

export function mapServiceRequestToOdooFields({
  submission,
  mapping,
  targetObject
}: OdooSyncPayload) {
  const policy = odooMappingSchema.safeParse(mapping);
  if (!policy.success || !submission || targetObject !== "crm_lead") return undefined;

  // Quotes carry a server-built plan/module summary in addition to the customer's note.
  const { message, requestTypeLabel, idempotencyKey, fullName, id } = submission;
  if (
    typeof id !== "string" ||
    !id.trim() ||
    id.length > 160 ||
    // Two 80-character popup names have a single separating space.
    typeof fullName !== "string" ||
    fullName.trim().length < 2 ||
    typeof idempotencyKey !== "string" ||
    fullName.length > (idempotencyKey.startsWith("popup-lead-") ? 161 : 160) ||
    typeof message !== "string" ||
    message.length > 65_536 ||
    !message.trim() ||
    (requestTypeLabel != null &&
      (typeof requestTypeLabel !== "string" || requestTypeLabel.length > 255)) ||
    !odooSyncJobPayloadSchema.shape.idempotencyKey.safeParse(idempotencyKey).success ||
    !idempotencyKey.trim()
  )
    return undefined;

  const parsed = contact.safeParse({
    companyName: submission.companyName ?? undefined,
    email: submission.email,
    city: submission.city ?? undefined,
    phone: submission.phone ?? undefined,
    country: submission.country ?? undefined
  });
  if (!parsed.success) return undefined;

  const { phoneField, includeCompany, includeCity, includeCountry } = policy.data;
  const { email, country, companyName, phone, city } = parsed.data;
  const description = [
    message,
    ...(includeCountry && country ? ["Country: " + country] : []),
    "Source: Taskedin Marketing Website",
    "Taskedin reference: " + odooSubmissionReference(id)
  ].join("\n");

  return {
    name: requestTypeLabel?.trim() || "Taskedin service request",
    type: "lead",
    contact_name: fullName.trim(),
    email_from: email,
    ...(includeCompany && companyName?.trim() ? { partner_name: companyName.trim() } : {}),
    ...(includeCity && city?.trim() ? { city: city.trim() } : {}),
    ...(phone?.trim() ? { [phoneField]: phone.trim() } : {}),
    description
  };
}
