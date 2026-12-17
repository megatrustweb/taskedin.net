import { describe, expect, it } from "vitest";

import { isoCountryCodes } from "./iso-country-values.ts";
import { popupLeadFieldsSchema, popupLeadReceiptSchema } from "./popup-lead.ts";
import {
  parsePopupLeadFields,
  parsePopupLeadReceipt,
  parsePublicServiceRequest
} from "./public-form-runtime.ts";
import { publicServiceRequestSchema } from "./phase-4b.ts";
import { defaultServiceRequestFormLabels as schemaDefaultServiceRequestFormLabels } from "./phase-4b.ts";
import { defaultServiceRequestFormLabels } from "./service-request-form-values.ts";

const validPopupLead = {
  companyName: "Taskedin",
  email: "person@example.com",
  firstName: "Test",
  lastName: "Person",
  phone: "+20 100 000 0000",
  role: "Manager"
};

const validServiceRequest = {
  country: "EG",
  email: "person@example.com",
  fullName: "Taskedin User",
  message: "I need help with a service request.",
  requestTypeId: "550e8400-e29b-41d4-a716-446655440000"
};

describe("browser-safe public form runtime", () => {
  it.each([
    validPopupLead,
    { ...validPopupLead, firstName: "  Test  ", role: "  Manager  " },
    { ...validPopupLead, firstName: "A" },
    { ...validPopupLead, email: "not-an-email" },
    { ...validPopupLead, phone: "+20/1234567" },
    { ...validPopupLead, role: "Lead\u0007" },
    { ...validPopupLead, extra: "not allowed" },
    null
  ])("matches the popup lead schema for %#", (input) => {
    const expected = popupLeadFieldsSchema.safeParse(input);
    const actual = parsePopupLeadFields(input);

    expect(actual.success).toBe(expected.success);
    if (actual.success && expected.success) expect(actual.data).toEqual(expected.data);
  });

  it("reports the exact invalid popup fields used by localized form feedback", () => {
    expect(
      parsePopupLeadFields({
        ...validPopupLead,
        email: "not-an-email",
        firstName: "A"
      })
    ).toEqual({ success: false, invalidFields: ["firstName", "email"] });
  });

  it.each([
    validServiceRequest,
    { ...validServiceRequest, companyName: "Taskedin", city: "Cairo", phone: "+201000000000" },
    { ...validServiceRequest, companyName: undefined },
    { ...validServiceRequest, extra: "stripped by the server schema" },
    { ...validServiceRequest, country: "Egypt" },
    { ...validServiceRequest, email: "not-an-email" },
    { ...validServiceRequest, fullName: "A" },
    { ...validServiceRequest, message: "Too short" },
    { ...validServiceRequest, requestTypeId: "not-a-uuid" },
    { ...validServiceRequest, attachmentMediaIds: [] },
    { ...validServiceRequest, attachmentMediaIds: new Array(1) },
    {
      ...validServiceRequest,
      attachmentMediaIds: [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
        "33333333-3333-4333-8333-333333333333",
        "44444444-4444-4444-8444-444444444444"
      ]
    },
    null
  ])("matches the service request schema for %#", (input) => {
    const expected = publicServiceRequestSchema.safeParse(input);
    const actual = parsePublicServiceRequest(input);

    expect(actual.success).toBe(expected.success);
    if (actual.success && expected.success) expect(actual.data).toEqual(expected.data);
  });

  it("reports the exact invalid service fields used by localized form feedback", () => {
    expect(
      parsePublicServiceRequest({
        ...validServiceRequest,
        country: "Egypt",
        email: "not-an-email",
        message: "Too short"
      })
    ).toEqual({ success: false, invalidFields: ["email", "country", "message"] });
  });

  it.each([
    {
      createdAt: "2026-09-29T20:00:00.000Z",
      id: "44444444-4444-4444-8444-444444444444",
      status: "NEW"
    },
    {
      createdAt: "2026-09-29T22:00:00+02:00",
      id: "44444444-4444-4444-8444-444444444444",
      status: "RESOLVED"
    },
    {
      createdAt: "not-a-date",
      id: "44444444-4444-4444-8444-444444444444",
      status: "NEW"
    },
    {
      createdAt: "2026-09-29T20:00:00.000Z",
      id: "not-a-uuid",
      status: "NEW"
    },
    {
      createdAt: "2026-09-29T20:00:00.000Z",
      extra: true,
      id: "44444444-4444-4444-8444-444444444444",
      status: "NEW"
    }
  ])("matches the popup receipt schema for %#", (input) => {
    const expected = popupLeadReceiptSchema.safeParse(input);
    expect(parsePopupLeadReceipt(input) !== null).toBe(expected.success);
  });

  it("keeps country values and bilingual label defaults identical to server contracts", () => {
    expect(isoCountryCodes).toHaveLength(249);
    expect(defaultServiceRequestFormLabels("ar")).toEqual(
      schemaDefaultServiceRequestFormLabels("ar")
    );
    expect(defaultServiceRequestFormLabels("en")).toEqual(
      schemaDefaultServiceRequestFormLabels("en")
    );
  });
});
