import { z } from "zod";

import { publicCtaInternalUrlSchema } from "./public-url.ts";

const stableIdentifierPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const stableExternalLinkKeyPattern = /^[a-z][a-z0-9_]{0,79}$/;
const safeRouteSlugPattern = /^(?!\.{1,2}$)[^/?#\\]+$/;

function hasOnlyPrintableRouteCharacters(value: string): boolean {
  return [...value].every((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint >= 32 && (codePoint < 127 || codePoint > 159);
  });
}

export const publicCtaLabelSchema = z
  .string()
  .trim()
  .max(120)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed in a CTA label.");

export const publicCtaPageIdSchema = z
  .string()
  .trim()
  .regex(stableIdentifierPattern, "A stable Page identifier is required.");

export const publicCtaExternalLinkKeySchema = z
  .string()
  .trim()
  .regex(stableExternalLinkKeyPattern, "A stable External Link key is required.");

export const publicCtaRouteSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(safeRouteSlugPattern, "A safe route slug is required.")
  .refine(hasOnlyPrintableRouteCharacters, "A safe route slug is required.");

export const publicCtaDestinationFieldShape = {
  pageId: publicCtaPageIdSchema.optional(),
  link: publicCtaInternalUrlSchema.optional(),
  externalLinkKey: publicCtaExternalLinkKeySchema.optional()
} as const;

type PublicCtaDestinationFieldInput = {
  pageId?: string;
  link?: string;
  externalLinkKey?: string;
};

export function requireExactlyOnePublicCtaDestination(
  value: PublicCtaDestinationFieldInput,
  context: z.RefinementCtx
): void {
  const count = [value.pageId, value.link, value.externalLinkKey].filter(Boolean).length;
  if (count !== 1) {
    context.addIssue({
      code: "custom",
      message: "Choose exactly one CTA destination."
    });
  }
}

export const publicCtaDestinationFieldsSchema = z
  .object(publicCtaDestinationFieldShape)
  .strict()
  .superRefine(requireExactlyOnePublicCtaDestination);

export const publicCtaDestinationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("page"), pageId: publicCtaPageIdSchema }).strict(),
  z.object({ kind: z.literal("path"), link: publicCtaInternalUrlSchema }).strict(),
  z
    .object({ kind: z.literal("external"), externalLinkKey: publicCtaExternalLinkKeySchema })
    .strict()
]);

export const publicCtaRouteSchema = z
  .object({
    id: publicCtaPageIdSchema,
    parentId: publicCtaPageIdSchema.nullable(),
    slugAr: publicCtaRouteSlugSchema,
    slugEn: publicCtaRouteSlugSchema
  })
  .strict();

export const publicCtaRouteCatalogueSchema = z.array(publicCtaRouteSchema).max(10_000);

export type PublicCtaDestination = z.infer<typeof publicCtaDestinationSchema>;
export type PublicCtaDestinationFields = z.infer<typeof publicCtaDestinationFieldsSchema>;
export type PublicCtaRoute = z.infer<typeof publicCtaRouteSchema>;
