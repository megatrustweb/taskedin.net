import { z } from "zod";

import { pagePurposeSchema } from "./page-composition.ts";
import { publicCtaPageIdSchema } from "./public-cta.ts";

export const publicPageTreeLocaleAvailabilitySchema = z
  .object({ ar: z.boolean(), en: z.boolean() })
  .strict();

export const publicPageTreeEntrySchema = z
  .object({
    id: publicCtaPageIdSchema,
    purpose: pagePurposeSchema.exclude(["NOT_FOUND"]),
    titleAr: z.string().max(1_000),
    titleEn: z.string().max(1_000),
    slugAr: z.string().max(200),
    slugEn: z.string().max(200),
    parentId: publicCtaPageIdSchema.nullable(),
    indexable: z.boolean(),
    updatedAt: z.string().datetime(),
    localeAvailability: publicPageTreeLocaleAvailabilitySchema,
    template: z
      .object({
        key: z.string().trim().min(1).max(160),
        nameAr: z.string().max(500),
        nameEn: z.string().max(500)
      })
      .strict()
  })
  .strict();

export const publicPageTreeResponseSchema = z.array(publicPageTreeEntrySchema).max(10_000);

export type PublicPageTreeEntry = z.infer<typeof publicPageTreeEntrySchema>;
export type PublicPageTreeLocaleAvailability = z.infer<
  typeof publicPageTreeLocaleAvailabilitySchema
>;
