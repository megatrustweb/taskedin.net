import {
  odooMappingSchema,
  odooSyncJobPayloadSchema,
  publicServiceRequestSchema
} from "@taskedin/shared-types-validation";
import type { OdooSyncPayload } from "./contract.ts";

const contact = publicServiceRequestSchema
  .pick({
    fullName: true,
    companyName: true,
    email: true,
    city: true,
    phone: true,
    country: true
  })
  .partial({ country: true });

export function mapServiceRequestToOdooFields({
  submission,
  mapping,
  targetObject
}: OdooSyncPayload) {
  const policy = odooMappingSchema.safeParse(mapping);
  if (!policy.success || !submission || targetObject !== "crm_lead") return undefined;

  // Quotes carry a server-built plan/module summary in addition to the customer's note.
  const { message, requestTypeLabel, idempotencyKey } = submission;
  if (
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
    fullName: submission.fullName,
    companyName: submission.companyName ?? undefined,
    email: submission.email,
    city: submission.city ?? undefined,
    phone: submission.phone ?? undefined,
    country: submission.country ?? undefined
  });
  if (!parsed.success || !parsed.data.fullName.trim()) return undefined;

  const { phoneField, includeCompany, includeCity, includeCountry } = policy.data;
  const { fullName, email, country, companyName, phone, city } = parsed.data;
  const description = [
    message,
    ...(includeCountry && country ? ["Country: " + country] : []),
    "Source: Taskedin Marketing Website"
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
