import { describe, expect, it } from "vitest";

import {
  defaultServiceRequestFormLabels,
  isoCountryCodes,
  publicServiceRequestSchema,
  serviceRequestFormLabelsSchema
} from "./index.ts";

describe("publicServiceRequestSchema", () => {
  const validRequest = {
    country: "EG",
    email: "team@example.test",
    fullName: "Taskedin Team",
    message: "Please help us evaluate Taskedin for our operations team.",
    requestTypeId: "550e8400-e29b-41d4-a716-446655440000"
  } as const;

  it("requires a canonical country, active request-type id, and twenty-character message", () => {
    expect(publicServiceRequestSchema.safeParse(validRequest).success).toBe(true);
    expect(
      publicServiceRequestSchema.safeParse({ ...validRequest, country: "Egypt" }).success
    ).toBe(false);
    expect(
      publicServiceRequestSchema.safeParse({ ...validRequest, requestTypeId: undefined }).success
    ).toBe(false);
    expect(
      publicServiceRequestSchema.safeParse({ ...validRequest, message: "Too short" }).success
    ).toBe(false);
  });

  it("exposes the complete ISO 3166-1 alpha-2 allowlist without duplicates", () => {
    expect(isoCountryCodes).toHaveLength(249);
    expect(new Set(isoCountryCodes).size).toBe(249);
  });

  it("keeps the complete 28-field Service Request label contract", () => {
    const english = defaultServiceRequestFormLabels("en");
    const arabic = defaultServiceRequestFormLabels("ar");

    expect(Object.keys(english)).toHaveLength(28);
    expect(Object.keys(arabic)).toHaveLength(28);
    expect(english).toMatchObject({
      fullName: "Full Name",
      companyName: "Company Name",
      phonePlaceholder: "Enter your phone number (optional)",
      country: "Country",
      city: "City",
      requestType: "Request Type",
      message: "Message",
      attachment: "Attachment",
      submit: "Send Request"
    });
    expect(arabic).toMatchObject({
      fullName: "الاسم الكامل",
      phonePlaceholder: "أدخل رقم الهاتف (اختياري)",
      requestType: "نوع الطلب",
      submit: "إرسال الطلب"
    });
    expect(serviceRequestFormLabelsSchema.parse(english)).toEqual(english);
  });
});
