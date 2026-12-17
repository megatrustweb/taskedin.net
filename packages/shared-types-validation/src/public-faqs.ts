import { z } from "zod";

const publicFaqIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

export const publicFaqCategoryKeySchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9][a-z0-9_-]*$/);

const publicFaqLabelSchema = z
  .string()
  .min(1)
  .max(300)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

const publicFaqAnswerSchema = z.string().min(1).max(30_000);

export const publicFaqCategorySchema = z
  .object({
    id: publicFaqIdSchema,
    key: publicFaqCategoryKeySchema,
    nameAr: publicFaqLabelSchema,
    nameEn: publicFaqLabelSchema,
    ordering: z.number().int().min(0).max(9_999)
  })
  .strict();

const publicFaqPageParentSchema = z
  .object({
    id: publicFaqIdSchema,
    slugAr: publicFaqLabelSchema,
    slugEn: publicFaqLabelSchema
  })
  .strict();

export const publicFaqPageReferenceSchema = z
  .object({
    id: publicFaqIdSchema,
    titleAr: publicFaqLabelSchema,
    titleEn: publicFaqLabelSchema,
    slugAr: publicFaqLabelSchema,
    slugEn: publicFaqLabelSchema,
    parent: publicFaqPageParentSchema.nullable()
  })
  .strict();

const publicFaqRelatedActionFields = {
  labelAr: publicFaqLabelSchema,
  labelEn: publicFaqLabelSchema
} as const;

export const publicFaqRelatedActionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("internal"),
      ...publicFaqRelatedActionFields,
      page: publicFaqPageReferenceSchema
    })
    .strict(),
  z
    .object({
      kind: z.literal("external"),
      ...publicFaqRelatedActionFields,
      externalLinkKey: publicFaqCategoryKeySchema
    })
    .strict()
]);

export const publicFaqItemSchema = z
  .object({
    id: publicFaqIdSchema,
    categoryKey: publicFaqCategoryKeySchema.nullable(),
    questionAr: publicFaqLabelSchema,
    questionEn: publicFaqLabelSchema,
    answerAr: publicFaqAnswerSchema,
    answerEn: publicFaqAnswerSchema,
    showOnHome: z.boolean(),
    ordering: z.number().int().min(0).max(9_999),
    category: publicFaqCategorySchema.nullable(),
    relatedAction: publicFaqRelatedActionSchema.nullable()
  })
  .strict();

export const publicFaqResponseSchema = z.array(publicFaqItemSchema).max(1_000);

export type PublicFaqCategory = z.infer<typeof publicFaqCategorySchema>;
export type PublicFaqItem = z.infer<typeof publicFaqItemSchema>;
export type PublicFaqRelatedAction = z.infer<typeof publicFaqRelatedActionSchema>;
export type PublicFaqResponse = z.infer<typeof publicFaqResponseSchema>;

export type PublicFaqResolution = {
  data: PublicFaqResponse | null;
  issues: z.ZodIssue[];
};

export function resolvePublicFaqs(input: unknown): PublicFaqResolution {
  const parsed = publicFaqResponseSchema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: null, issues: parsed.error.issues };
}
