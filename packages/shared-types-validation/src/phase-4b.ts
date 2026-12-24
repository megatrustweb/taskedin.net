import { z } from "zod";

import { isoCountryCodeSchema } from "./iso-country-schema.ts";
import { validQuotePhone } from "./public-form-runtime.ts";
import type { ServiceRequestFormLabels } from "./service-request-form-values.ts";

export {
  defaultServiceRequestFormLabels,
  type ServiceRequestFormLabels
} from "./service-request-form-values.ts";

const serviceRequestLabelSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

export const serviceRequestFormLabelsSchema: z.ZodType<ServiceRequestFormLabels> = z
  .object({
    attachment: serviceRequestLabelSchema,
    attachmentUnavailable: serviceRequestLabelSchema,
    city: serviceRequestLabelSchema,
    cityPlaceholder: serviceRequestLabelSchema,
    companyName: serviceRequestLabelSchema,
    companyNamePlaceholder: serviceRequestLabelSchema,
    country: serviceRequestLabelSchema,
    countryPlaceholder: serviceRequestLabelSchema,
    email: serviceRequestLabelSchema,
    emailPlaceholder: serviceRequestLabelSchema,
    errorDescription: serviceRequestLabelSchema,
    errorTitle: serviceRequestLabelSchema,
    fullName: serviceRequestLabelSchema,
    fullNamePlaceholder: serviceRequestLabelSchema,
    message: serviceRequestLabelSchema,
    messageHelp: serviceRequestLabelSchema,
    messagePlaceholder: serviceRequestLabelSchema,
    phone: serviceRequestLabelSchema,
    phonePlaceholder: serviceRequestLabelSchema,
    requestType: serviceRequestLabelSchema,
    requestTypePlaceholder: serviceRequestLabelSchema,
    required: serviceRequestLabelSchema,
    submit: serviceRequestLabelSchema,
    submitting: serviceRequestLabelSchema,
    successDescription: serviceRequestLabelSchema,
    successTitle: serviceRequestLabelSchema,
    unavailableDescription: serviceRequestLabelSchema,
    unavailableTitle: serviceRequestLabelSchema
  })
  .strict();

export const publicServiceRequestSchema = z.object({
  idempotencyKey: z.uuidv4().optional(),
  fullName: z.string().min(2).max(160),
  companyName: z.string().max(160).optional(),
  email: z.email().max(220),
  phone: z.string().max(80).optional(),
  country: isoCountryCodeSchema,
  city: z.string().max(100).optional(),
  requestTypeId: z.uuid(),
  message: z.string().min(20).max(4000),
  attachmentMediaIds: z.array(z.uuid()).max(3).optional(),
  captchaToken: z.string().max(2000).optional()
});

export type PublicServiceRequestInput = z.infer<typeof publicServiceRequestSchema>;

const quoteResourceId = z.string().trim().min(1).max(128);

export const publicPricingQuoteSchema = z.strictObject({
  fullName: z.string().trim().min(2).max(160),
  companyName: z.string().trim().min(2).max(160),
  email: z.string().trim().pipe(z.email().max(220)),
  phone: z.string().trim().refine(validQuotePhone),
  country: isoCountryCodeSchema,
  pricingPlanId: quoteResourceId,
  teamSize: z.number().int().min(1).max(10_000_000),
  pricingModuleIds: z
    .array(quoteResourceId)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length)
    .optional(),
  message: z.string().max(4000).optional(),
  idempotencyKey: z.uuidv4(),
  captchaToken: z.string().max(2000).optional()
});

export type PublicPricingQuoteInput = z.infer<typeof publicPricingQuoteSchema>;

export const prismaOdooTargetObjectValues = ["CRM_LEAD", "HELPDESK_TICKET"] as const;
export const prismaOdooTargetObjectSchema = z.enum(prismaOdooTargetObjectValues);
export type PrismaOdooTargetObject = z.infer<typeof prismaOdooTargetObjectSchema>;

export const odooSyncJobPayloadSchema = z
  .strictObject({
    version: z.number().int().positive().max(2_147_483_646),
    syncLogId: z.uuid(),
    formSubmissionId: z.uuid().nullish(),
    popupLeadSubmissionId: z.uuid().nullish(),
    idempotencyKey: z.string().min(8).max(160),
    targetObject: prismaOdooTargetObjectSchema,
    requestedBy: z.string().optional()
  })
  .refine((value) => Boolean(value.formSubmissionId) !== Boolean(value.popupLeadSubmissionId));

export type OdooSyncJobPayload = z.infer<typeof odooSyncJobPayloadSchema>;

export const redirectStatusCodeSchema = z.union([z.literal(301), z.literal(302)]);
export const publicRedirectSchema = z.object({
  sourcePath: z.string().min(1).max(500),
  targetPath: z.string().min(1).max(500),
  statusCode: redirectStatusCodeSchema,
  language: z.enum(["ar", "en"]).optional(),
  active: z.boolean().default(true)
});

export type PublicRedirectInput = z.infer<typeof publicRedirectSchema>;

export const analyticsEventSchema = z.object({
  name: z.string().min(1).max(80),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional()
});

export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;

export const contentQaIssueSeveritySchema = z.enum(["info", "warning", "error"]);
export const contentQaIssueSchema = z.object({
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  field: z.string().min(1),
  severity: contentQaIssueSeveritySchema,
  message: z.string().min(1)
});

export type ContentQaIssue = z.infer<typeof contentQaIssueSchema>;
