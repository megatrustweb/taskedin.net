import { z } from "zod";

import { publicMediaSchema } from "./public-media.ts";
import { blockIconKeys } from "./block-icons.ts";
import { isSafePublicHttpUrl } from "./public-url-sanitizers.ts";

export { pricingPlanLabels } from "./pricing-labels.ts";

export const MAX_PUBLISHED_PRICING_PLANS = 5;

const managedPricingTextSchema = z
  .string()
  .trim()
  .max(1_000)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

export const pricingPlanKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9_-]+$/);

export const localizedPricingTextSchema = z
  .object({
    ar: managedPricingTextSchema,
    en: managedPricingTextSchema
  })
  .strict()
  .refine((value) => Boolean(value.ar || value.en), "At least one localized value is required.");

export const pricingPlanDetailsV1Schema = z
  .object({
    version: z.literal(1),
    features: z
      .array(
        localizedPricingTextSchema.safeExtend({
          iconKey: z.enum(blockIconKeys).optional(),
          iconMediaId: z
            .string()
            .regex(/^[A-Za-z0-9_-]{1,128}$/)
            .optional()
        })
      )
      .max(50),
    limits: z.array(localizedPricingTextSchema).max(20).default([]),
    trialLabel: localizedPricingTextSchema.optional(),
    trialExternalLinkKey: pricingPlanKeySchema.optional(),
    ctaContactPage: z.literal(true).optional()
  })
  .strict();

export type PricingPlanDetailsV1 = z.infer<typeof pricingPlanDetailsV1Schema>;

export const pricingComparisonCellSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("included") }).strict(),
  z.object({ kind: z.literal("unavailable") }).strict(),
  z.object({ kind: z.literal("missing") }).strict(),
  z
    .object({
      kind: z.literal("text"),
      ar: managedPricingTextSchema,
      en: managedPricingTextSchema
    })
    .strict()
    .refine((value) => Boolean(value.ar || value.en), "At least one localized value is required."),
  z
    .object({
      kind: z.literal("number"),
      value: z.number().finite().nonnegative(),
      suffixAr: managedPricingTextSchema.optional(),
      suffixEn: managedPricingTextSchema.optional()
    })
    .strict()
]);

export const pricingComparisonGroupSchema = z
  .object({
    key: pricingPlanKeySchema,
    labelAr: managedPricingTextSchema,
    labelEn: managedPricingTextSchema,
    ordering: z.number().int().min(0).max(10_000)
  })
  .strict();

export const pricingComparisonValuesV1Schema = z
  .object({
    version: z.literal(1),
    group: pricingComparisonGroupSchema,
    tooltipAr: managedPricingTextSchema.optional(),
    tooltipEn: managedPricingTextSchema.optional(),
    cells: z.record(pricingPlanKeySchema, pricingComparisonCellSchema)
  })
  .strict();

export type PricingComparisonCell = z.infer<typeof pricingComparisonCellSchema>;
export type PricingComparisonValuesV1 = z.infer<typeof pricingComparisonValuesV1Schema>;

const pricingAmountSchema = z.union([
  z.number().finite().nonnegative(),
  z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d+)?$/)
]);

export const pricingCurrencyCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{3}$/)
  .refine((value) => value !== "TBD", "Placeholder currency codes are not allowed.");

export const pricingDisplayModes = ["annualSavings", "seasonalOffer"] as const;
export const pricingDisplayModeSchema = z.enum(pricingDisplayModes);

const optionalPricingCampaignTimestampSchema = z
  .union([z.literal(""), z.string().datetime({ offset: true })])
  .optional();

export const pricingPlanSelectionSchema = z
  .array(z.string().trim().min(1).max(128))
  .max(MAX_PUBLISHED_PRICING_PLANS)
  .refine((ids) => ids.length === new Set(ids).size, "Select a plan only once.");

export const publicPricingTeaserConfigSchema = z
  .object({
    defaultBillingPeriod: z.enum(["monthly", "yearly"]).default("yearly"),
    offerEndsAt: optionalPricingCampaignTimestampSchema,
    offerStartsAt: optionalPricingCampaignTimestampSchema,
    pricingDisplayMode: pricingDisplayModeSchema.default("annualSavings"),
    selectedPlanIds: pricingPlanSelectionSchema.optional(),
    showFeatures: z.boolean().optional(),
    showModules: z.boolean().optional(),
    showLimits: z.boolean().optional(),
    showBillingToggle: z.boolean().default(true)
  })
  .passthrough()
  .superRefine((config, context) => {
    if (!config.offerStartsAt || !config.offerEndsAt) return;
    if (Date.parse(config.offerEndsAt) <= Date.parse(config.offerStartsAt)) {
      context.addIssue({
        code: "custom",
        message: "The offer end must be after the offer start.",
        path: ["offerEndsAt"]
      });
    }
  });

export type PricingDisplayMode = z.infer<typeof pricingDisplayModeSchema>;
export type PublicPricingTeaserConfig = z.infer<typeof publicPricingTeaserConfigSchema>;

export function resolveActivePricingDisplayMode(
  input: unknown,
  now = new Date()
): PricingDisplayMode {
  const parsed = publicPricingTeaserConfigSchema.safeParse(input);
  if (!parsed.success || parsed.data.pricingDisplayMode !== "seasonalOffer") {
    return "annualSavings";
  }

  const startsAt = parsed.data.offerStartsAt ? Date.parse(parsed.data.offerStartsAt) : null;
  const endsAt = parsed.data.offerEndsAt ? Date.parse(parsed.data.offerEndsAt) : null;
  const current = now.getTime();
  if ((startsAt !== null && current < startsAt) || (endsAt !== null && current >= endsAt)) {
    return "annualSavings";
  }
  return "seasonalOffer";
}

export const publicPricingModuleSchema = z
  .object({
    id: z.string().min(1),
    nameAr: managedPricingTextSchema,
    nameEn: managedPricingTextSchema,
    iconMediaId: z.string().min(1).nullable(),
    iconKey: z.enum(blockIconKeys).nullish(),
    linkPageId: z.string().min(1).max(128).nullish(),
    linkUrl: z.string().max(2048).refine(isSafePublicHttpUrl).nullish(),
    tooltipAr: managedPricingTextSchema.nullable(),
    tooltipEn: managedPricingTextSchema.nullable(),
    ordering: z.number().int().min(0)
  })
  .strict();

export const pricingTypes = ["FIXED", "STARTING_FROM", "REQUEST_QUOTE"] as const;
export const pricingTypeSchema = z.enum(pricingTypes);
export type PricingType = z.infer<typeof pricingTypeSchema>;

export const publicPricingPlanSchema = z
  .object({
    id: z.string().min(1),
    key: pricingPlanKeySchema,
    pricingType: pricingTypeSchema,
    quoteTitleAr: managedPricingTextSchema.nullish(),
    quoteTitleEn: managedPricingTextSchema.nullish(),
    quoteDescriptionAr: managedPricingTextSchema.nullish(),
    quoteDescriptionEn: managedPricingTextSchema.nullish(),
    quoteButtonAr: managedPricingTextSchema.nullish(),
    quoteButtonEn: managedPricingTextSchema.nullish(),
    showTrialButton: z.boolean().optional(),
    nameAr: managedPricingTextSchema,
    nameEn: managedPricingTextSchema,
    descriptionAr: managedPricingTextSchema.nullable(),
    descriptionEn: managedPricingTextSchema.nullable(),
    monthlyPrice: pricingAmountSchema.nullable(),
    yearlyPrice: pricingAmountSchema.nullable(),
    monthlyPriceBeforeDiscount: pricingAmountSchema.nullable(),
    yearlyPriceBeforeDiscount: pricingAmountSchema.nullable(),
    currency: pricingCurrencyCodeSchema.nullable(),
    isMostPopular: z.boolean(),
    ordering: z.number().int().min(0),
    ctaLabelAr: managedPricingTextSchema.nullable(),
    ctaLabelEn: managedPricingTextSchema.nullable(),
    ctaExternalLinkKey: pricingPlanKeySchema.nullable(),
    details: pricingPlanDetailsV1Schema,
    modules: z.array(publicPricingModuleSchema).max(100)
  })
  .strict()
  .refine(
    (plan) =>
      plan.pricingType !== "REQUEST_QUOTE" ||
      [
        plan.monthlyPrice,
        plan.yearlyPrice,
        plan.monthlyPriceBeforeDiscount,
        plan.yearlyPriceBeforeDiscount,
        plan.currency
      ].every((value) => value === null),
    "Quote-only plans must not expose pricing data."
  )
  .refine(
    (plan) =>
      (!plan.details.trialLabel && !plan.details.trialExternalLinkKey) ||
      (plan.pricingType !== "REQUEST_QUOTE" && plan.showTrialButton),
    "Trial overrides are only public for priced plans with a visible trial."
  )
  .refine(
    (plan) =>
      !plan.details.ctaContactPage ||
      (plan.pricingType !== "REQUEST_QUOTE" && !plan.ctaExternalLinkKey),
    "The Contact page is an exclusive primary destination for priced plans."
  );

export const publicPricingComparisonRowSchema = z
  .object({
    id: z.string().min(1),
    labelAr: managedPricingTextSchema,
    labelEn: managedPricingTextSchema,
    ordering: z.number().int().min(0),
    values: pricingComparisonValuesV1Schema
  })
  .strict();

export const publicPricingResponseSchema = z
  .object({
    plans: z.array(publicPricingPlanSchema).max(MAX_PUBLISHED_PRICING_PLANS),
    modules: z.array(publicPricingModuleSchema).max(100),
    comparisonRows: z.array(publicPricingComparisonRowSchema).max(500),
    media: z.array(publicMediaSchema).max(500)
  })
  .strict();

export type PublicPricingModule = z.infer<typeof publicPricingModuleSchema>;
export type PublicPricingPlan = z.infer<typeof publicPricingPlanSchema>;
export type PublicPricingComparisonRow = z.infer<typeof publicPricingComparisonRowSchema>;
export type PublicPricingResponse = z.infer<typeof publicPricingResponseSchema>;

export type PricingContractResolution<T> = {
  data: T | null;
  issues: z.ZodIssue[];
};

export function resolvePricingPlanDetails(
  input: unknown
): PricingContractResolution<PricingPlanDetailsV1> {
  const parsed = pricingPlanDetailsV1Schema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: null, issues: parsed.error.issues };
}

export function resolvePricingComparisonValues(
  input: unknown
): PricingContractResolution<PricingComparisonValuesV1> {
  const parsed = pricingComparisonValuesV1Schema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: null, issues: parsed.error.issues };
}

export function resolvePublicPricing(
  input: unknown
): PricingContractResolution<PublicPricingResponse> {
  const parsed = publicPricingResponseSchema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: null, issues: parsed.error.issues };
}
