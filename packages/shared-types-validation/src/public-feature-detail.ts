import { z } from "zod";

import {
  publicCtaDestinationFieldsSchema,
  publicCtaExternalLinkKeySchema,
  publicCtaLabelSchema,
  publicCtaPageIdSchema
} from "./public-cta.ts";
import { publicFeatureIconKeySchema } from "./public-feature.ts";
import {
  publicCanonicalUrlSchema,
  publicCtaInternalUrlSchema,
  publicSamePageAnchorSchema
} from "./public-url.ts";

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

const plainTextSchema = (maximum: number, required = true) => {
  const schema = z
    .string()
    .trim()
    .max(maximum)
    .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");
  return required ? schema.min(1) : schema;
};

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
  .refine(hasOnlySafeFormattedLinks, "Only allowlisted formatting and safe links are allowed.");

function withUniqueIds<T extends z.ZodRawShape>(schema: z.ZodObject<T>, field: string) {
  return schema.superRefine((content, context) => {
    const items = content[field as keyof typeof content];
    if (!Array.isArray(items)) return;
    const seen = new Set<string>();
    items.forEach((item, index) => {
      const id = typeof item === "object" && item !== null ? (item as { id?: unknown }).id : null;
      if (typeof id === "string" && seen.has(id)) {
        context.addIssue({
          code: "custom",
          message: "Feature Detail item identifiers must be unique.",
          path: [field, index, "id"]
        });
      }
      if (typeof id === "string") seen.add(id);
    });
  });
}

export const featureDetailItemLimit = 12;
const iconColor = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .optional();

const trustItemSchema = z
  .object({
    id: stableIdentifierSchema,
    iconKey: publicFeatureIconKeySchema,
    iconColor,
    label: plainTextSchema(160)
  })
  .strict();

const detailItemSchema = z
  .object({
    id: stableIdentifierSchema,
    iconKey: publicFeatureIconKeySchema,
    iconColor,
    title: managedDisplayTextSchema(240),
    description: formattedDescriptionSchema
  })
  .strict();

const processItemSchema = z
  .object({
    id: stableIdentifierSchema,
    title: managedDisplayTextSchema(240),
    description: formattedDescriptionSchema
  })
  .strict();

const mediaItemSchema = z
  .object({
    id: stableIdentifierSchema,
    title: z.union([managedDisplayTextSchema(240), z.string().trim().length(0)]).optional(),
    description: formattedDescriptionSchema.optional(),
    mediaId: stableIdentifierSchema,
    actionLabel: publicCtaLabelSchema.optional(),
    actionPageId: publicCtaPageIdSchema.optional(),
    actionLink: publicCtaInternalUrlSchema.optional(),
    actionExternalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    openInNewTab: z.boolean().optional()
  })
  .strict()
  .superRefine((item, context) => {
    const destinationCount = [
      item.actionPageId,
      item.actionLink,
      item.actionExternalLinkKey
    ].filter(Boolean).length;
    if (destinationCount > 1) {
      context.addIssue({ code: "custom", message: "Choose at most one media-card destination." });
    }
    if (Boolean(item.actionLabel) !== (destinationCount === 1)) {
      context.addIssue({
        code: "custom",
        message: "A media-card action label and destination must be configured together."
      });
    }
  });

const headingShape = {
  eyebrow: plainTextSchema(160),
  title: managedDisplayTextSchema(500),
  description: formattedDescriptionSchema
} as const;

export const publicFeatureDetailHeroContentSchema = withUniqueIds(
  z
    .object({
      ...headingShape,
      tourLabel: publicCtaLabelSchema.optional(),
      primaryCtaLabel: publicCtaLabelSchema,
      secondaryCtaLabel: publicCtaLabelSchema,
      trustItems: z.array(trustItemSchema).length(3)
    })
    .strict(),
  "trustItems"
);

export const publicFeatureDetailProblemContentSchema = withUniqueIds(
  z
    .object({
      ...headingShape,
      problems: z
        .array(detailItemSchema.extend({ showBorderGlow: z.boolean().optional() }))
        .min(1)
        .max(featureDetailItemLimit)
    })
    .strict(),
  "problems"
);

export const publicFeatureDetailProcessContentSchema = withUniqueIds(
  z
    .object({
      ...headingShape,
      steps: z.array(processItemSchema).min(1).max(featureDetailItemLimit)
    })
    .strict(),
  "steps"
);

export const publicFeatureDetailBenefitsContentSchema = z
  .object({
    ...headingShape,
    benefits: z.array(detailItemSchema).min(1).max(featureDetailItemLimit),
    teamTitle: managedDisplayTextSchema(500),
    teamDescription: formattedDescriptionSchema,
    teamUseCases: z.array(detailItemSchema).min(1).max(featureDetailItemLimit)
  })
  .strict()
  .superRefine((content, context) => {
    for (const field of ["benefits", "teamUseCases"] as const) {
      const seen = new Set<string>();
      content[field].forEach((item, index) => {
        if (seen.has(item.id)) {
          context.addIssue({
            code: "custom",
            message: "Feature Detail item identifiers must be unique.",
            path: [field, index, "id"]
          });
        }
        seen.add(item.id);
      });
    }
  });

export const publicFeatureDetailMediaContentSchema = withUniqueIds(
  z
    .object({
      ...headingShape,
      mediaItems: z.array(mediaItemSchema).min(1).max(featureDetailItemLimit)
    })
    .strict(),
  "mediaItems"
);

export const publicFeatureDetailRelatedContentSchema = z
  .object({
    ...headingShape,
    learnMoreLabel: publicCtaLabelSchema,
    allFeaturesLabel: publicCtaLabelSchema.optional()
  })
  .strict();

export const publicFeatureDetailCtaContentSchema = withUniqueIds(
  z
    .object({
      ...headingShape,
      primaryCtaLabel: publicCtaLabelSchema,
      secondaryCtaLabel: publicCtaLabelSchema,
      trustItems: z.array(trustItemSchema).length(3)
    })
    .strict(),
  "trustItems"
);

export const publicFeatureDetailContentSchemaByPreset = {
  featureDetailHero: publicFeatureDetailHeroContentSchema,
  featureDetailProblem: publicFeatureDetailProblemContentSchema,
  featureDetailProcess: publicFeatureDetailProcessContentSchema,
  featureDetailBenefits: publicFeatureDetailBenefitsContentSchema,
  featureDetailMedia: publicFeatureDetailMediaContentSchema,
  featureDetailRelated: publicFeatureDetailRelatedContentSchema,
  featureDetailCta: publicFeatureDetailCtaContentSchema
} as const;

const emptySettingsSchema = z.object({}).strict();
const relatedSettingsSchema = z
  .object({ relatedFeaturePageIds: z.array(publicCtaPageIdSchema).length(4) })
  .strict()
  .superRefine((settings, context) => {
    const seen = new Set<string>();
    settings.relatedFeaturePageIds.forEach((id, index) => {
      if (seen.has(id)) {
        context.addIssue({
          code: "custom",
          message: "Related Feature Page identifiers must be unique.",
          path: ["relatedFeaturePageIds", index]
        });
      }
      seen.add(id);
    });
  });

export const publicFeatureDetailSettingsSchemaByPreset = {
  featureDetailHero: z
    .object({
      mediaId: stableIdentifierSchema.optional(),
      showBreadcrumb: z.boolean().optional(),
      showTour: z.boolean().optional(),
      tourDestination: publicCtaDestinationFieldsSchema.optional()
    })
    .strict(),
  featureDetailProblem: emptySettingsSchema,
  featureDetailProcess: emptySettingsSchema,
  featureDetailBenefits: emptySettingsSchema,
  featureDetailMedia: emptySettingsSchema,
  featureDetailRelated: relatedSettingsSchema,
  featureDetailCta: emptySettingsSchema
} as const;

export type PublicFeatureDetailPreset = keyof typeof publicFeatureDetailContentSchemaByPreset;
export type PublicFeatureDetailHeroContent = z.infer<typeof publicFeatureDetailHeroContentSchema>;
export type PublicFeatureDetailProblemContent = z.infer<
  typeof publicFeatureDetailProblemContentSchema
>;
export type PublicFeatureDetailProcessContent = z.infer<
  typeof publicFeatureDetailProcessContentSchema
>;
export type PublicFeatureDetailBenefitsContent = z.infer<
  typeof publicFeatureDetailBenefitsContentSchema
>;
export type PublicFeatureDetailMediaContent = z.infer<typeof publicFeatureDetailMediaContentSchema>;
export type PublicFeatureDetailRelatedContent = z.infer<
  typeof publicFeatureDetailRelatedContentSchema
>;
export type PublicFeatureDetailCtaContent = z.infer<typeof publicFeatureDetailCtaContentSchema>;
