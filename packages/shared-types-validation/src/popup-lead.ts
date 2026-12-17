import { z } from "zod";

import type { SupportedLanguage } from "./enums.ts";
import { serviceRequestFormLabelsSchema, type ServiceRequestFormLabels } from "./phase-4b.ts";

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

function safePlainText(minimum: number, maximum: number) {
  return z
    .string()
    .trim()
    .min(minimum)
    .max(maximum)
    .refine((value) => !containsUnsafePlainTextCharacter(value), "Plain text is required.");
}

const leadLabelSchema = safePlainText(1, 500);

export const popupLeadFieldsSchema = z
  .object({
    firstName: safePlainText(2, 80),
    lastName: safePlainText(2, 80),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(30)
      .regex(/^[0-9+().\- ]+$/, "Use only phone-number characters."),
    email: z
      .string()
      .trim()
      .max(220)
      .refine((value) => !containsUnsafePlainTextCharacter(value), "Plain text is required.")
      .pipe(z.email()),
    companyName: safePlainText(2, 160),
    role: safePlainText(2, 160)
  })
  .strict();

export type PopupLeadFields = z.infer<typeof popupLeadFieldsSchema>;

export const popupLeadFormLabelsSchema = z
  .object({
    version: z.literal(1),
    firstName: leadLabelSchema,
    firstNamePlaceholder: leadLabelSchema,
    lastName: leadLabelSchema,
    lastNamePlaceholder: leadLabelSchema,
    phone: leadLabelSchema,
    phonePlaceholder: leadLabelSchema,
    email: leadLabelSchema,
    emailPlaceholder: leadLabelSchema,
    companyName: leadLabelSchema,
    companyNamePlaceholder: leadLabelSchema,
    role: leadLabelSchema,
    rolePlaceholder: leadLabelSchema,
    required: leadLabelSchema,
    submit: leadLabelSchema,
    submitting: leadLabelSchema,
    successTitle: leadLabelSchema,
    successDescription: leadLabelSchema,
    errorTitle: leadLabelSchema,
    errorDescription: leadLabelSchema
  })
  .strict();

export type PopupLeadFormLabels = z.infer<typeof popupLeadFormLabelsSchema>;

export const popupLeadSubmissionInputSchema = z
  .object({
    popupCampaignId: z.uuid(),
    campaignPublicRevision: z.number().int().positive(),
    pageId: z.uuid(),
    language: z.enum(["ar", "en"]),
    idempotencyKey: z.uuid(),
    ...popupLeadFieldsSchema.shape
  })
  .strict();

export type PopupLeadSubmissionInput = z.infer<typeof popupLeadSubmissionInputSchema>;

export const popupLeadReceiptSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED"]),
    createdAt: z.iso.datetime({ offset: true })
  })
  .strict();

export type PopupLeadReceipt = z.infer<typeof popupLeadReceiptSchema>;

export function defaultPopupLeadFormLabels(language: SupportedLanguage): PopupLeadFormLabels {
  const ar = language === "ar";
  return {
    version: 1,
    firstName: ar ? "الاسم الأول" : "First name",
    firstNamePlaceholder: ar ? "أدخل الاسم الأول" : "Enter your first name",
    lastName: ar ? "اسم العائلة" : "Last name",
    lastNamePlaceholder: ar ? "أدخل اسم العائلة" : "Enter your last name",
    phone: ar ? "رقم الهاتف" : "Phone number",
    phonePlaceholder: ar ? "أدخل رقم الهاتف" : "Enter your phone number",
    email: ar ? "البريد الإلكتروني" : "Email",
    emailPlaceholder: "name@company.com",
    companyName: ar ? "اسم الشركة" : "Company name",
    companyNamePlaceholder: ar ? "أدخل اسم الشركة" : "Enter your company name",
    role: ar ? "المسمى الوظيفي" : "Role",
    rolePlaceholder: ar ? "أدخل المسمى الوظيفي" : "Enter your role",
    required: ar ? "مطلوب" : "Required",
    submit: ar ? "إرسال البيانات" : "Send details",
    submitting: ar ? "جارٍ إرسال البيانات…" : "Sending details…",
    successTitle: ar ? "تم إرسال بياناتك" : "Details sent",
    successDescription: ar
      ? "شكرًا لك. أصبحت بياناتك جاهزة للمراجعة."
      : "Thank you. Your details are ready for review.",
    errorTitle: ar ? "تعذر إرسال بياناتك" : "We couldn’t send your details",
    errorDescription: ar
      ? "راجع الحقول المحددة وحاول مرة أخرى."
      : "Review the highlighted fields and try again."
  };
}

function normalizeLegacyLabels(
  labels: ServiceRequestFormLabels,
  language: SupportedLanguage
): PopupLeadFormLabels {
  return {
    ...defaultPopupLeadFormLabels(language),
    phone: labels.phone,
    email: labels.email,
    emailPlaceholder: labels.emailPlaceholder,
    companyName: labels.companyName,
    required: labels.required,
    submit: labels.submit,
    submitting: labels.submitting,
    successTitle: labels.successTitle,
    successDescription: labels.successDescription,
    errorTitle: labels.errorTitle,
    errorDescription: labels.errorDescription
  };
}

export function normalizePersistedPopupLeadFormLabels(
  value: unknown,
  language: SupportedLanguage
): PopupLeadFormLabels {
  const current = popupLeadFormLabelsSchema.safeParse(value);
  if (current.success) return current.data;

  const legacy = serviceRequestFormLabelsSchema.safeParse(value);
  if (legacy.success) return normalizeLegacyLabels(legacy.data, language);

  throw current.error;
}
