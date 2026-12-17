import { z } from "zod";
import { publicCanonicalUrlSchema } from "./public-url.ts";
import { publicFooterContentSchema } from "./public-shell.ts";

const text = z
  .string()
  .max(10000)
  .refine((value) => !/[<>]/.test(value), "Raw markup is not allowed.");
const label = z.union([text, z.object({ ar: text, en: text }).strict()]);
const legacyLink = z
  .object({
    id: z.string().max(128).optional(),
    label: label.optional(),
    labelAr: text.optional(),
    labelEn: text.optional(),
    navigationItemId: z.string().min(1).max(128).optional(),
    externalLinkKey: z.string().min(1).max(80).optional(),
    url: publicCanonicalUrlSchema.optional(),
    href: publicCanonicalUrlSchema.optional(),
    openInNewTab: z.boolean().optional()
  })
  .strict()
  .refine(
    (value) =>
      [value.navigationItemId, value.externalLinkKey, value.url || value.href].filter(Boolean)
        .length === 1
  );

export const legacyPublicFooterContentSchema = z
  .object({
    placement: z.enum(["navigation", "policy"]).optional(),
    text: label.optional(),
    links: z.array(legacyLink).max(64).optional()
  })
  .strict();

export const footerAuthoringContentSchema = z.union([
  publicFooterContentSchema,
  legacyPublicFooterContentSchema
]);
