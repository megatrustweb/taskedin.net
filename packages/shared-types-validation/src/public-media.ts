import { z } from "zod";
import { publicCanonicalUrlSchema } from "./public-url.ts";
import { publicMediaMimeTypes, publicMediaVariantMimeTypes } from "./public-media-values.ts";

export {
  isSectionMediaText,
  type SectionMediaText,
  articleMediaLimit,
  articleRowSize,
  isPublicMediaMimeType,
  isPublicMediaVariantMimeType,
  publicMediaMimeTypes,
  publicMediaVariantMimeTypes
} from "./public-media-values.ts";

const publicMediaIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
const altTextSchema = z
  .string()
  .max(500)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

export const publicMediaMimeTypeSchema = z.enum(publicMediaMimeTypes);
export const publicMediaVariantMimeTypeSchema = z.enum(publicMediaVariantMimeTypes);
export const publicImageRevisionSchema = z.int().positive();

const focalPointSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1)
  })
  .strict();

export const publicMediaVariantSchema = z
  .object({
    url: publicCanonicalUrlSchema,
    mimeType: publicMediaVariantMimeTypeSchema,
    width: z.number().int().min(64).max(3840),
    height: z.number().int().min(1).max(3840)
  })
  .strict();

export const publicMediaSchema = z
  .object({
    id: publicMediaIdSchema,
    url: publicCanonicalUrlSchema,
    mimeType: publicMediaMimeTypeSchema,
    imageRevision: publicImageRevisionSchema.optional(),
    width: z.number().int().min(1).max(16_384).optional(),
    height: z.number().int().min(1).max(16_384).optional(),
    altTextAr: altTextSchema,
    altTextEn: altTextSchema,
    captionAr: z
      .string()
      .max(1000)
      .regex(/^[^<>]*$/)
      .optional(),
    captionEn: z
      .string()
      .max(1000)
      .regex(/^[^<>]*$/)
      .optional(),
    focalPoint: focalPointSchema.optional(),
    variants: z.array(publicMediaVariantSchema).max(10).default([])
  })
  .strict()
  .superRefine((media, context) => {
    if ((media.width === undefined) !== (media.height === undefined)) {
      context.addIssue({
        code: "custom",
        path: [media.width === undefined ? "width" : "height"],
        message: "Public media width and height must be provided together."
      });
    }
  });

export type PublicMedia = z.infer<typeof publicMediaSchema>;
export type PublicMediaVariant = z.infer<typeof publicMediaVariantSchema>;

export type PublicMediaResolution = {
  data: PublicMedia | null;
  issues: z.ZodIssue[];
};

export function resolvePublicMedia(input: unknown): PublicMediaResolution {
  const parsed = publicMediaSchema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: null, issues: parsed.error.issues };
}
