import { describe, expect, it } from "vitest";

import {
  defaultPopupLeadFormLabels,
  normalizePersistedPopupLeadFormLabels,
  popupLeadFieldsSchema,
  popupLeadFormLabelsSchema,
  popupLeadReceiptSchema,
  popupLeadSubmissionInputSchema
} from "./popup-lead.ts";
import { defaultServiceRequestFormLabels } from "./phase-4b.ts";

const campaignId = "550e8400-e29b-41d4-a716-446655440000";
const pageId = "550e8400-e29b-41d4-a716-446655440001";
const idempotencyKey = "550e8400-e29b-41d4-a716-446655440002";

function validFields() {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    phone: "+20 (10) 123-4567.",
    email: "ada@example.test",
    companyName: "Analytical Engines",
    role: "Founder"
  };
}

function validInput() {
  return {
    popupCampaignId: campaignId,
    campaignPublicRevision: 2,
    pageId,
    language: "en" as const,
    idempotencyKey,
    ...validFields()
  };
}

describe("popup lead labels", () => {
  it("pins the complete version-one English and Arabic defaults", () => {
    expect(defaultPopupLeadFormLabels("en")).toEqual({
      version: 1,
      firstName: "First name",
      firstNamePlaceholder: "Enter your first name",
      lastName: "Last name",
      lastNamePlaceholder: "Enter your last name",
      phone: "Phone number",
      phonePlaceholder: "Enter your phone number",
      email: "Email",
      emailPlaceholder: "name@company.com",
      companyName: "Company name",
      companyNamePlaceholder: "Enter your company name",
      role: "Role",
      rolePlaceholder: "Enter your role",
      required: "Required",
      submit: "Send details",
      submitting: "Sending details…",
      successTitle: "Details sent",
      successDescription: "Thank you. Your details are ready for review.",
      errorTitle: "We couldn’t send your details",
      errorDescription: "Review the highlighted fields and try again."
    });
    expect(defaultPopupLeadFormLabels("ar")).toEqual({
      version: 1,
      firstName: "الاسم الأول",
      firstNamePlaceholder: "أدخل الاسم الأول",
      lastName: "اسم العائلة",
      lastNamePlaceholder: "أدخل اسم العائلة",
      phone: "رقم الهاتف",
      phonePlaceholder: "أدخل رقم الهاتف",
      email: "البريد الإلكتروني",
      emailPlaceholder: "name@company.com",
      companyName: "اسم الشركة",
      companyNamePlaceholder: "أدخل اسم الشركة",
      role: "المسمى الوظيفي",
      rolePlaceholder: "أدخل المسمى الوظيفي",
      required: "مطلوب",
      submit: "إرسال البيانات",
      submitting: "جارٍ إرسال البيانات…",
      successTitle: "تم إرسال بياناتك",
      successDescription: "شكرًا لك. أصبحت بياناتك جاهزة للمراجعة.",
      errorTitle: "تعذر إرسال بياناتك",
      errorDescription: "راجع الحقول المحددة وحاول مرة أخرى."
    });
    expect(Object.keys(defaultPopupLeadFormLabels("en"))).toHaveLength(20);
  });

  it("normalizes only exact legacy persisted labels", () => {
    const legacy = {
      ...defaultServiceRequestFormLabels("en"),
      email: "Work email",
      phone: "Direct phone",
      companyName: "Business",
      emailPlaceholder: "you@business.test",
      submit: "Talk to us"
    };

    expect(normalizePersistedPopupLeadFormLabels(legacy, "en")).toEqual({
      ...defaultPopupLeadFormLabels("en"),
      email: "Work email",
      phone: "Direct phone",
      companyName: "Business",
      emailPlaceholder: "you@business.test",
      submit: "Talk to us",
      submitting: legacy.submitting,
      successTitle: legacy.successTitle,
      successDescription: legacy.successDescription,
      errorTitle: legacy.errorTitle,
      errorDescription: legacy.errorDescription
    });
    expect(normalizePersistedPopupLeadFormLabels(legacy, "en")).toMatchObject({
      phonePlaceholder: "Enter your phone number",
      companyNamePlaceholder: "Enter your company name"
    });
    expect(normalizePersistedPopupLeadFormLabels(defaultPopupLeadFormLabels("ar"), "ar")).toEqual(
      defaultPopupLeadFormLabels("ar")
    );
    expect(() => normalizePersistedPopupLeadFormLabels({ ...legacy, version: 1 }, "en")).toThrow();
    expect(() =>
      normalizePersistedPopupLeadFormLabels(
        { ...defaultPopupLeadFormLabels("en"), extra: "x" },
        "en"
      )
    ).toThrow();
  });

  it("rejects missing, unknown, HTML, and control-character label values", () => {
    const labels = defaultPopupLeadFormLabels("en");
    const missingRole: Partial<typeof labels> = { ...labels };
    delete missingRole.role;
    expect(popupLeadFormLabelsSchema.safeParse(missingRole).success).toBe(false);
    expect(popupLeadFormLabelsSchema.safeParse({ ...labels, arbitrary: "x" }).success).toBe(false);
    expect(popupLeadFormLabelsSchema.safeParse({ ...labels, submit: "<b>Send</b>" }).success).toBe(
      false
    );
    expect(popupLeadFormLabelsSchema.safeParse({ ...labels, submit: "Send\u0000" }).success).toBe(
      false
    );
    expect(popupLeadFormLabelsSchema.safeParse({ ...labels, submit: "Send\u0085" }).success).toBe(
      false
    );
  });
});

describe("popup lead submission contracts", () => {
  it("accepts exact field bounds and allowed phone punctuation", () => {
    const maxEmail = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(61)}.${"d".repeat(29)}`;
    expect(maxEmail).toHaveLength(220);
    expect(
      popupLeadFieldsSchema.safeParse({
        firstName: "aa",
        lastName: "b".repeat(80),
        phone: "+1()- .",
        email: maxEmail,
        companyName: "c".repeat(160),
        role: "rr"
      }).success
    ).toBe(true);
    expect(popupLeadSubmissionInputSchema.parse(validInput())).toEqual(validInput());
  });

  it.each([
    ["firstName", "a"],
    ["firstName", "a".repeat(81)],
    ["lastName", "b"],
    ["lastName", "b".repeat(81)],
    ["phone", "123456"],
    ["phone", "1".repeat(31)],
    ["companyName", "c"],
    ["companyName", "c".repeat(161)],
    ["role", "r"],
    ["role", "r".repeat(161)]
  ])("rejects an out-of-bound %s", (field, value) => {
    expect(popupLeadFieldsSchema.safeParse({ ...validFields(), [field]: value }).success).toBe(
      false
    );
  });

  it("rejects missing, unknown, unsafe, malformed, and unverified context values", () => {
    const missingRole: Partial<ReturnType<typeof validFields>> = { ...validFields() };
    delete missingRole.role;
    expect(popupLeadFieldsSchema.safeParse(missingRole).success).toBe(false);
    expect(popupLeadFieldsSchema.safeParse({ ...validFields(), message: "hello" }).success).toBe(
      false
    );
    expect(
      popupLeadFieldsSchema.safeParse({ ...validFields(), firstName: "<b>Ada</b>" }).success
    ).toBe(false);
    expect(popupLeadFieldsSchema.safeParse({ ...validFields(), role: "Lead\u0007" }).success).toBe(
      false
    );
    expect(
      popupLeadFieldsSchema.safeParse({ ...validFields(), phone: "+20/1234567" }).success
    ).toBe(false);
    expect(
      popupLeadFieldsSchema.safeParse({ ...validFields(), email: "not-an-email" }).success
    ).toBe(false);
    expect(
      popupLeadSubmissionInputSchema.safeParse({ ...validInput(), pageId: "page-home" }).success
    ).toBe(false);
    expect(
      popupLeadSubmissionInputSchema.safeParse({ ...validInput(), campaignPublicRevision: 0 })
        .success
    ).toBe(false);
  });

  it("returns only the public-safe receipt", () => {
    const receipt = {
      id: campaignId,
      status: "NEW",
      createdAt: "2026-09-29T12:00:00.000Z"
    };
    expect(popupLeadReceiptSchema.parse(receipt)).toEqual(receipt);
    expect(
      popupLeadReceiptSchema.safeParse({ ...receipt, email: "ada@example.test" }).success
    ).toBe(false);
  });
});
