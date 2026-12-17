import { z } from "zod";

import { publicCtaLabelSchema } from "./public-cta.ts";
import { publicMediaSchema } from "./public-media.ts";

const publicOnboardingIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

export const publicOnboardingCategoryKeySchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9][a-z0-9_-]*$/);

const publicOnboardingLabelSchema = z
  .string()
  .min(1)
  .max(160)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

const publicOnboardingTextSchema = z
  .string()
  .max(1_000)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

export const publicOnboardingVideoUrlSchema = z
  .string()
  .url()
  .max(2_048)
  .refine((value) => value.startsWith("https://"), "Onboarding video links must use HTTPS.");

export const publicOnboardingCategorySchema = z
  .object({
    id: publicOnboardingIdSchema,
    key: publicOnboardingCategoryKeySchema,
    nameAr: publicOnboardingLabelSchema,
    nameEn: publicOnboardingLabelSchema,
    ordering: z.number().int().min(0).max(9_999)
  })
  .strict();

export const publicOnboardingTutorialSchema = z
  .object({
    id: publicOnboardingIdSchema,
    titleAr: publicOnboardingLabelSchema,
    titleEn: publicOnboardingLabelSchema,
    descriptionAr: publicOnboardingTextSchema.nullable(),
    descriptionEn: publicOnboardingTextSchema.nullable(),
    ctaLabelAr: publicCtaLabelSchema.nullable().optional().default(null),
    ctaLabelEn: publicCtaLabelSchema.nullable().optional().default(null),
    category: publicOnboardingCategorySchema.nullable(),
    durationSeconds: z.number().int().min(1).max(86_400).nullable(),
    isFeatured: z.boolean(),
    ordering: z.number().int().min(0).max(9_999),
    videoSourceUrl: publicOnboardingVideoUrlSchema.nullable(),
    uploadedMediaId: publicOnboardingIdSchema.nullable(),
    thumbnailMediaId: publicOnboardingIdSchema.nullable()
  })
  .strict();

export const publicOnboardingResponseSchema = z
  .object({
    categories: z.array(publicOnboardingCategorySchema).max(100),
    items: z.array(publicOnboardingTutorialSchema).max(500),
    media: z.array(publicMediaSchema).max(512)
  })
  .strict();

export type PublicOnboardingCategory = z.infer<typeof publicOnboardingCategorySchema>;
export type PublicOnboardingTutorial = z.infer<typeof publicOnboardingTutorialSchema>;
export type PublicOnboardingResponse = z.infer<typeof publicOnboardingResponseSchema>;

export type PublicOnboardingResolution = {
  data: PublicOnboardingResponse | null;
  issues: z.ZodIssue[];
};

export function resolvePublicOnboarding(input: unknown): PublicOnboardingResolution {
  const parsed = publicOnboardingResponseSchema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: null, issues: parsed.error.issues };
}
