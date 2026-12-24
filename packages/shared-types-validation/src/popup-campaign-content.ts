import { z } from "zod";

import { blockIconKeys } from "./block-icons.ts";
import type { SupportedLanguage } from "./enums.ts";
import { normalizePersistedPopupLeadFormLabels, popupLeadFormLabelsSchema } from "./popup-lead.ts";
import { publicCanonicalUrlSchema, publicSamePageAnchorSchema } from "./public-url.ts";

const stableIdentifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "A stable identifier is required.");

function hasValidManagedHighlightMarkup(value: string): boolean {
  const tokenPattern = /<\/?highlight>/g;
  let depth = 0;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenPattern.exec(value))) {
    if (/[<>]/.test(value.slice(cursor, match.index))) return false;
    const closing = match[0].startsWith("</");
    if (closing) {
      if (depth !== 1 || value.slice(cursor, match.index).trim().length === 0) return false;
      depth = 0;
    } else {
      if (depth !== 0) return false;
      depth = 1;
    }
    cursor = match.index + match[0].length;
  }
  return depth === 0 && !/[<>]/.test(value.slice(cursor));
}

const managedDisplayTextSchema = (maximum: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maximum)
    .refine(
      hasValidManagedHighlightMarkup,
      "Only exact, non-nested <highlight>...</highlight> emphasis is allowed."
    );

const formattedLinkSchema = z.union([publicCanonicalUrlSchema, publicSamePageAnchorSchema]);

function hasOnlySafeFormattedLinks(value: string): boolean {
  if (/[<>]/.test(value)) return false;
  const linkPattern = /\[[^\]\n]+\]\(([^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = linkPattern.exec(value))) {
    if (!formattedLinkSchema.safeParse(match[1]).success) return false;
  }
  return true;
}

const formattedDescriptionSchema = z
  .string()
  .trim()
  .max(4_000)
  .refine(hasOnlySafeFormattedLinks, "Only allowlisted formatting and safe links are allowed.")
  .default("");

export const popupPlainLabelSchema = (maximum: number) =>
  z
    .string()
    .trim()
    .max(maximum)
    .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

const popupBenefitSchema = z
  .object({
    id: stableIdentifierSchema,
    text: managedDisplayTextSchema(500),
    iconKey: z.enum(blockIconKeys).optional(),
    iconColor: z
      .string()
      .regex(/^#[a-fA-F0-9]{6}$/u)
      .optional(),
    iconMediaId: stableIdentifierSchema.optional()
  })
  .strict();

const commonShape = {
  headline: managedDisplayTextSchema(500),
  description: formattedDescriptionSchema,
  dismissLabel: popupPlainLabelSchema(160).min(1),
  closeLabel: popupPlainLabelSchema(160).min(1),
  imageAlt: popupPlainLabelSchema(500)
};

export const popupOfferLocalizedContentSchema = z
  .object({
    ...commonShape,
    benefits: z.array(popupBenefitSchema).max(8),
    ctaLabel: popupPlainLabelSchema(120)
  })
  .strict()
  .superRefine((content, context) => {
    const identifiers = new Set<string>();
    content.benefits.forEach((benefit, index) => {
      if (identifiers.has(benefit.id)) {
        context.addIssue({
          code: "custom",
          path: ["benefits", index, "id"],
          message: "Benefit identifiers must be unique."
        });
      }
      identifiers.add(benefit.id);
    });
  });

export const popupContactLocalizedContentSchema = z
  .object({ ...commonShape, formLabels: popupLeadFormLabelsSchema })
  .strict();

const persistedContactContentSchema = z
  .object({ ...commonShape, formLabels: z.unknown() })
  .strict();

export function parsePersistedPopupContactLocalizedContent(
  value: unknown,
  language: SupportedLanguage
): PopupContactLocalizedContent {
  const content = persistedContactContentSchema.parse(value);
  return popupContactLocalizedContentSchema.parse({
    ...content,
    formLabels: normalizePersistedPopupLeadFormLabels(content.formLabels, language)
  });
}

export const popupCampaignLocalizedContentSchema = popupOfferLocalizedContentSchema;
export type PopupOfferLocalizedContent = z.infer<typeof popupOfferLocalizedContentSchema>;
export type PopupContactLocalizedContent = z.infer<typeof popupContactLocalizedContentSchema>;
export type PopupCampaignLocalizedContent = PopupOfferLocalizedContent;
