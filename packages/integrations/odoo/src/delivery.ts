import { odooMappingSchema, popupLeadFieldsSchema } from "@taskedin/shared-types-validation";
import type { OdooFormSubmissionInput, OdooSyncPayload } from "./contract.ts";

// Keep delivery and Admin reconciliation on the same projection. In particular, never
// forward attachments, campaign configuration, page paths or user-supplied metadata.
export const odooDeliverySelect = {
  mapping: true,
  routeKey: true,
  idempotencyKey: true,
  formSubmissionId: true,
  popupLeadSubmissionId: true,
  formSubmission: {
    select: {
      fullName: true,
      companyName: true,
      email: true,
      phone: true,
      country: true,
      city: true,
      message: true,
      requestType: { select: { labelEn: true, labelAr: true } }
    }
  },
  popupLeadSubmission: {
    select: {
      firstName: true,
      lastName: true,
      companyName: true,
      email: true,
      phone: true,
      role: true,
      campaignNameAr: true,
      campaignNameEn: true,
      language: true
    }
  }
} as const;

interface DeliveryRow {
  mapping: unknown;
  routeKey: string | null;
  idempotencyKey: string;
  formSubmissionId: string | null;
  popupLeadSubmissionId: string | null;
  formSubmission:
    | (Omit<OdooFormSubmissionInput, "id" | "idempotencyKey" | "requestTypeLabel"> & {
        requestType: { labelEn: string; labelAr: string } | null;
      })
    | null;
  popupLeadSubmission: {
    firstName: string;
    lastName: string;
    companyName: string;
    email: string;
    phone: string;
    role: string;
    campaignNameAr: string;
    campaignNameEn: string;
    language: "AR" | "EN";
  } | null;
}

export function odooDeliveryPayload(log: DeliveryRow): OdooSyncPayload | undefined {
  const mapping = odooMappingSchema.safeParse(log.mapping);
  if (!mapping.success) return;
  const { formSubmissionId, popupLeadSubmissionId, idempotencyKey } = log;
  const base = { targetObject: "crm_lead", mapping: mapping.data } as const;

  if (log.routeKey === "popup_lead" && popupLeadSubmissionId) {
    const lead = log.popupLeadSubmission;
    if (!lead || formSubmissionId || log.formSubmission) return;
    const { firstName, lastName, companyName, phone, email, role } = lead;
    const fields = popupLeadFieldsSchema.safeParse({
      firstName,
      lastName,
      companyName,
      phone,
      email,
      role
    });
    if (!fields.success) return;
    const contact = fields.data;
    const ar = lead.language === "AR";
    return {
      ...base,
      submission: {
        id: popupLeadSubmissionId,
        idempotencyKey,
        fullName: contact.firstName + " " + contact.lastName,
        companyName: contact.companyName,
        email: contact.email,
        phone: contact.phone,
        message: (ar ? "المسمى الوظيفي: " : "Role: ") + contact.role,
        requestTypeLabel:
          (ar ? lead.campaignNameAr : lead.campaignNameEn).trim() ||
          (ar ? "استفسار من الموقع" : "Website inquiry")
      }
    };
  }
  if (!formSubmissionId || !log.formSubmission || popupLeadSubmissionId || log.popupLeadSubmission)
    return;
  const { requestType, ...submission } = log.formSubmission;
  return {
    ...base,
    submission: {
      ...submission,
      id: formSubmissionId,
      idempotencyKey,
      requestTypeLabel: requestType?.labelEn || requestType?.labelAr || log.routeKey
    }
  };
}
