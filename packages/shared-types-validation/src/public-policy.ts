import { z } from "zod";

import { publicCtaExternalLinkKeySchema, publicCtaPageIdSchema } from "./public-cta.ts";
import { publicInternalUrlSchema } from "./public-url.ts";

const plainPolicyTextSchema = z
  .string()
  .max(2_000)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed in policy labels.");

const requiredPolicyTextSchema = plainPolicyTextSchema.trim().min(1);

export const publicPolicyCopyStatuses = ["pending", "approved"] as const;
export const publicPolicyCopyStatusSchema = z.enum(publicPolicyCopyStatuses);

export const publicPolicyIconKeys = [
  "document",
  "privacy",
  "terms",
  "returns",
  "delivery",
  "contact",
  "help"
] as const;
export const publicPolicyIconKeySchema = z.enum(publicPolicyIconKeys);

export const publicPolicyDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Policy dates must use ISO YYYY-MM-DD format.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Policy date must be a real calendar date.");

export const publicPolicyHeroSettingsSchema = z
  .object({
    version: z.literal(1).default(1),
    effectiveDate: publicPolicyDateSchema.nullable().default(null),
    lastUpdatedDate: publicPolicyDateSchema.nullable().default(null),
    showBreadcrumb: z.boolean().default(true)
  })
  .strict();

export const publicPolicyDocumentSettingsSchema = z
  .object({
    version: z.literal(1).default(1),
    copyStatus: publicPolicyCopyStatusSchema.default("pending"),
    showTableOfContents: z.boolean().default(true)
  })
  .strict();

export const publicPolicyHeroContentSchema = z
  .object({
    eyebrow: plainPolicyTextSchema.optional(),
    title: requiredPolicyTextSchema,
    description: plainPolicyTextSchema.optional(),
    homeLabel: requiredPolicyTextSchema,
    effectiveDateLabel: requiredPolicyTextSchema,
    lastUpdatedLabel: requiredPolicyTextSchema,
    languageLabel: requiredPolicyTextSchema,
    languageValue: requiredPolicyTextSchema,
    missingDateLabel: requiredPolicyTextSchema
  })
  .strict();

export const publicPolicyDocumentContentSchema = z
  .object({
    html: z.string().max(100_000),
    tableOfContentsLabel: requiredPolicyTextSchema,
    pendingNotice: requiredPolicyTextSchema,
    emptyState: requiredPolicyTextSchema
  })
  .strict();

export const publicPolicyRelatedCardSchema = z
  .object({
    id: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9_-]+$/),
    iconKey: publicPolicyIconKeySchema,
    title: requiredPolicyTextSchema,
    description: plainPolicyTextSchema.optional(),
    actionLabel: requiredPolicyTextSchema,
    actionExternalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    actionLink: publicInternalUrlSchema.optional(),
    actionPageId: publicCtaPageIdSchema.optional()
  })
  .strict()
  .superRefine((card, context) => {
    const destinationCount = [
      card.actionPageId,
      card.actionLink,
      card.actionExternalLinkKey
    ].filter(Boolean).length;
    if (destinationCount !== 1) {
      context.addIssue({
        code: "custom",
        message: "Choose exactly one related-policy action destination."
      });
    }
  });

export const publicPolicyRelatedContentSchema = z
  .object({
    eyebrow: plainPolicyTextSchema.optional(),
    title: requiredPolicyTextSchema,
    description: plainPolicyTextSchema.optional(),
    cards: z.array(publicPolicyRelatedCardSchema).max(4)
  })
  .strict();

export const publicPolicyCtaContentSchema = z
  .object({
    title: requiredPolicyTextSchema,
    description: plainPolicyTextSchema.optional(),
    actionLabel: plainPolicyTextSchema.optional(),
    actionExternalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    actionLink: publicInternalUrlSchema.nullable().optional(),
    actionPageId: publicCtaPageIdSchema.optional()
  })
  .strict()
  .superRefine((content, context) => {
    const destinationCount = [
      content.actionPageId,
      content.actionLink,
      content.actionExternalLinkKey
    ].filter(Boolean).length;
    if (destinationCount > 1) {
      context.addIssue({
        code: "custom",
        message: "Choose at most one policy CTA destination."
      });
    }
  });

export type PublicPolicyCopyStatus = z.infer<typeof publicPolicyCopyStatusSchema>;
export type PublicPolicyHeroSettings = z.infer<typeof publicPolicyHeroSettingsSchema>;
export type PublicPolicyDocumentSettings = z.infer<typeof publicPolicyDocumentSettingsSchema>;
export type PublicPolicyHeroContent = z.infer<typeof publicPolicyHeroContentSchema>;
export type PublicPolicyDocumentContent = z.infer<typeof publicPolicyDocumentContentSchema>;
export type PublicPolicyRelatedContent = z.infer<typeof publicPolicyRelatedContentSchema>;
export type PublicPolicyRelatedCard = z.infer<typeof publicPolicyRelatedCardSchema>;
export type PublicPolicyCtaContent = z.infer<typeof publicPolicyCtaContentSchema>;
