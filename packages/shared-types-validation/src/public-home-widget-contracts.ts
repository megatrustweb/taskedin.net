import { z } from "zod";

import { blockIconKeys } from "./block-icons.ts";
import { parseManagedRotatingText } from "./managed-rotating-text.ts";
import {
  publicCtaExternalLinkKeySchema,
  publicCtaLabelSchema,
  publicCtaPageIdSchema
} from "./public-cta.ts";
import { publicCanonicalUrlSchema } from "./public-url.ts";

const safeIdentifierPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

const optionalMediaReferenceSchema = z
  .string()
  .trim()
  .max(128)
  .refine(
    (value) => value === "" || safeIdentifierPattern.test(value),
    "A safe Media Library identifier is required."
  )
  .optional();

const optionalPublicLinkSchema = z.union([z.literal(""), publicCanonicalUrlSchema]).optional();
const optionalControlLabelSchema = z.string().trim().max(120).optional();
const optionalCapabilityCopySchema = z.string().trim().max(1_200).optional();

export const publicIntegrationIconKeys = blockIconKeys;

export const publicIntegrationIconKeySchema = z.enum(publicIntegrationIconKeys);

export const publicChecklistContentSchema = z.looseObject({
  benefits: z
    .array(
      z.looseObject({
        iconMediaId: optionalMediaReferenceSchema,
        iconKey: z.union([z.literal(""), z.enum(blockIconKeys)]).optional()
      })
    )
    .optional()
});

export const publicIntegrationsConfigSchema = z.looseObject({
  hubMediaId: optionalMediaReferenceSchema
});

const hubTextSchema = z
  .string()
  .trim()
  .max(120)
  .refine((value) =>
    parseManagedRotatingText(value).segments.every((segment) =>
      segment.kind === "static"
        ? !/[<>]/.test(segment.text)
        : segment.options.every((option) => !/[<>]/.test(option))
    )
  );

export const publicIntegrationItemSchema = z
  .object({
    iconKey: publicIntegrationIconKeySchema.default("plug"),
    id: z
      .string()
      .trim()
      .regex(safeIdentifierPattern, "A stable safe integration identifier is required."),
    mediaId: optionalMediaReferenceSchema,
    title: z.string().trim().max(120).optional()
  })
  .passthrough();

export const publicIntegrationsContentSchema = z
  .object({
    hubText: hubTextSchema.optional(),
    integrations: z.array(publicIntegrationItemSchema).max(12).default([])
  })
  .passthrough()
  .superRefine((content, context) => {
    const seenIds = new Set<string>();
    content.integrations.forEach((integration, index) => {
      if (seenIds.has(integration.id)) {
        context.addIssue({
          code: "custom",
          message: "Integration identifiers must be unique.",
          path: ["integrations", index, "id"]
        });
      }
      seenIds.add(integration.id);
    });
  });

export const publicPlatformCapabilityCardSchema = z
  .object({
    actionExternalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    actionLabel: publicCtaLabelSchema.optional(),
    actionLink: optionalPublicLinkSchema,
    actionPageId: publicCtaPageIdSchema.optional(),
    featurePageId: z.string().uuid().optional(),
    featureCategoryId: z.string().uuid().optional(),
    featurePresentationId: z.string().uuid().optional(),
    boardTitle: z.string().trim().max(180).optional(),
    description: optionalCapabilityCopySchema,
    heading: z.string().trim().max(180).optional(),
    id: z
      .string()
      .trim()
      .regex(safeIdentifierPattern, "A stable safe capability identifier is required."),
    mediaId: optionalMediaReferenceSchema,
    title: z.string().trim().max(180).optional(),
    tone: z.enum(["teal", "purple", "orange", "green", "pink", "lavender"]).default("teal")
  })
  .passthrough()
  .superRefine((card, context) => {
    if (
      (card.featureCategoryId &&
        Object.keys(card).some(
          (key) => !["id", "featureCategoryId", "mediaId", "tone"].includes(key)
        )) ||
      (card.featurePresentationId && !card.featurePageId) ||
      (card.featurePageId &&
        Object.keys(card).some(
          (key) => !["id", "featurePageId", "featurePresentationId", "tone"].includes(key)
        ))
    ) {
      context.addIssue({
        code: "custom",
        message: "Linked feature cards store references and a tone."
      });
    }
    const destinationCount = [
      card.actionPageId,
      card.actionLink,
      card.actionExternalLinkKey
    ].filter(Boolean).length;
    if (destinationCount > 1) {
      context.addIssue({
        code: "custom",
        message: "Choose at most one Platform Capability action destination."
      });
    }
  });

function featureHighlightsSchema(maximum?: number) {
  const rows = z.array(publicPlatformCapabilityCardSchema);
  return z
    .object({
      featureHighlights: (maximum ? rows.max(maximum) : rows).default([])
    })
    .passthrough()
    .superRefine((content, context) => {
      const seenIds = new Set<string>();
      content.featureHighlights.forEach((capability, index) => {
        if (seenIds.has(capability.id)) {
          context.addIssue({
            code: "custom",
            message: "Platform capability identifiers must be unique.",
            path: ["featureHighlights", index, "id"]
          });
        }
        seenIds.add(capability.id);
      });
    });
}

export const publicPlatformCapabilitiesContentSchema = featureHighlightsSchema(6);
export const publicBackdropCarouselContentSchema = featureHighlightsSchema();

// Older snapshots can be read without the original SVG assets. Drop only
// these reserved references when saving or copying a Device Hero.
export const retiredHeroMediaFields = [
  "leftOrbMediaId",
  "rightOrbMediaId",
  "backgroundMediaId"
] as const;

export const publicHomeHeroConfigSchema = z
  .object({
    desktopMediaId: optionalMediaReferenceSchema,
    mediaId: optionalMediaReferenceSchema,
    mobileMediaId: optionalMediaReferenceSchema
  })
  .passthrough()
  .transform((config) => {
    for (const field of retiredHeroMediaFields) delete config[field];
    return config;
  });

export const publicHomeBlogListingConfigSchema = z
  .object({
    selectedBlogPostIds: z.array(z.string().uuid()).max(3).default([])
  })
  .passthrough();

const publicHomeFaqIdSchema = z
  .string()
  .trim()
  .regex(safeIdentifierPattern, "A safe FAQ identifier is required.");

export const publicHomeFaqAccordionConfigSchema = z
  .object({
    faqColumnOneIds: z.array(publicHomeFaqIdSchema).max(6).default([]),
    faqColumnTwoIds: z.array(publicHomeFaqIdSchema).max(6).default([])
  })
  .passthrough()
  .superRefine((config, context) => {
    const seenIds = new Set<string>();
    for (const [columnKey, ids] of [
      ["faqColumnOneIds", config.faqColumnOneIds],
      ["faqColumnTwoIds", config.faqColumnTwoIds]
    ] as const) {
      ids.forEach((id, index) => {
        if (seenIds.has(id)) {
          context.addIssue({
            code: "custom",
            message: "A Home FAQ can only appear once across both columns.",
            path: [columnKey, index]
          });
        }
        seenIds.add(id);
      });
    }
  });

export const publicShowcaseSliderConfigSchema = z
  .object({
    autoplay: z.boolean().default(true),
    autoplayIntervalMs: z.number().int().min(3_000).max(60_000).default(3_500),
    loop: z.boolean().default(true),
    primaryCtaLink: optionalPublicLinkSchema
  })
  .passthrough();

export const publicFeaturesWheelV2ConfigSchema = z
  .object({
    showCardIndex: z.boolean().optional(),
    initialCardIndex: z.number().int().min(0).max(24).default(0),
    showTerminalCard: z.boolean().default(true)
  })
  .passthrough();

export const publicSolutionTabTones = ["teal", "purple", "blue", "rose", "green"] as const;

export const publicSolutionTabToneSchema = z.enum(publicSolutionTabTones);

export const publicSolutionTabsConfigSchema = z
  .object({
    autoplay: z.boolean().default(true),
    autoplayIntervalMs: z.number().int().min(3_000).max(60_000).default(5_000)
  })
  .passthrough();

export const publicSolutionTabSlideSchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(safeIdentifierPattern, "A stable safe solution slide identifier is required."),
    label: z.string().trim().max(160).optional(),
    mediaId: optionalMediaReferenceSchema
  })
  .passthrough();

export const publicSolutionTabItemSchema = z
  .object({
    ctaLabel: publicCtaLabelSchema.optional(),
    ctaPageId: publicCtaPageIdSchema.optional(),
    description: z.string().trim().max(1_200).optional(),
    externalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    eyebrow: z.string().trim().max(120).optional(),
    id: z
      .string()
      .trim()
      .regex(safeIdentifierPattern, "A stable safe solution-tab identifier is required."),
    link: optionalPublicLinkSchema,
    openInNewTab: z.boolean().optional(),
    slides: z.array(publicSolutionTabSlideSchema).max(6).default([]),
    tabLabel: z.string().trim().max(120).optional(),
    tags: z.array(z.string().trim().min(1).max(80)).max(8).default([]),
    title: z.string().trim().max(240).optional(),
    tone: publicSolutionTabToneSchema.default("teal")
  })
  .passthrough()
  .superRefine((item, context) => {
    const destinationCount = [item.ctaPageId, item.link, item.externalLinkKey].filter(
      Boolean
    ).length;
    if (destinationCount > 1) {
      context.addIssue({
        code: "custom",
        message: "Choose at most one solution-tab CTA destination."
      });
    }
    const slideIds = new Set<string>();
    item.slides.forEach((slide, index) => {
      if (slideIds.has(slide.id)) {
        context.addIssue({
          code: "custom",
          message: "Solution slide identifiers must be unique within a tab.",
          path: ["slides", index, "id"]
        });
      }
      slideIds.add(slide.id);
    });
  });

export const publicSolutionTabsContentSchema = z
  .object({
    carouselLabel: optionalControlLabelSchema,
    nextLabel: optionalControlLabelSchema,
    previousLabel: optionalControlLabelSchema,
    slideLabel: optionalControlLabelSchema,
    solutions: z.array(publicSolutionTabItemSchema).max(8).default([])
  })
  .passthrough()
  .superRefine((content, context) => {
    const ids = new Set<string>();
    content.solutions.forEach((item, index) => {
      if (ids.has(item.id)) {
        context.addIssue({
          code: "custom",
          message: "Solution-tab identifiers must be unique.",
          path: ["solutions", index, "id"]
        });
      }
      ids.add(item.id);
    });
  });

export const publicShowcaseSliderCardSchema = z
  .object({
    ctaLabel: publicCtaLabelSchema.optional(),
    ctaPageId: publicCtaPageIdSchema.optional(),
    description: z.string().trim().max(1_200).optional(),
    externalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    featurePageId: z.string().uuid().optional(),
    featureCategoryId: z.string().uuid().optional(),
    featurePresentationId: z.string().uuid().optional(),
    iconMediaId: optionalMediaReferenceSchema,
    id: z
      .string()
      .trim()
      .regex(safeIdentifierPattern, "A stable safe card identifier is required."),
    imageMediaId: optionalMediaReferenceSchema,
    link: optionalPublicLinkSchema,
    openInNewTab: z.boolean().optional(),
    title: z.string().trim().max(160).optional()
  })
  .passthrough()
  .superRefine((card, context) => {
    if (
      (card.featureCategoryId &&
        Object.keys(card).some(
          (key) => !["id", "featureCategoryId", "imageMediaId"].includes(key)
        )) ||
      (card.featurePresentationId && !card.featurePageId) ||
      (card.featurePageId &&
        Object.keys(card).some(
          (key) => !["id", "featurePageId", "featurePresentationId"].includes(key)
        ))
    ) {
      context.addIssue({
        code: "custom",
        message: "Linked feature cards store references only."
      });
    }
    const destinationCount = [card.ctaPageId, card.link, card.externalLinkKey].filter(
      Boolean
    ).length;
    if (destinationCount > 1) {
      context.addIssue({
        code: "custom",
        message: "Choose at most one showcase-card CTA destination."
      });
    }
  });

export const publicFeaturesWheelTerminalCardSchema = z
  .object({
    ctaLabel: publicCtaLabelSchema.optional(),
    ctaPageId: publicCtaPageIdSchema.optional(),
    externalLinkKey: publicCtaExternalLinkKeySchema.optional(),
    link: optionalPublicLinkSchema,
    openInNewTab: z.boolean().optional(),
    title: z.string().trim().max(240).optional(),
    wheelLabel: z.string().trim().max(160).optional()
  })
  .passthrough()
  .superRefine((card, context) => {
    const destinationCount = [card.ctaPageId, card.link, card.externalLinkKey].filter(
      Boolean
    ).length;
    if (destinationCount > 1) {
      context.addIssue({
        code: "custom",
        message: "Choose at most one Features Wheel terminal-card CTA destination."
      });
    }
  });

export const publicShowcaseSliderContentSchema = z
  .object({
    autoplayStartLabel: optionalControlLabelSchema,
    autoplayStopLabel: optionalControlLabelSchema,
    carouselLabel: optionalControlLabelSchema,
    containedPresentationLabel: optionalControlLabelSchema,
    cards_grid: z.array(publicShowcaseSliderCardSchema).max(24).default([]),
    immersiveEyebrow: z.string().trim().max(120).optional(),
    immersivePresentationLabel: optionalControlLabelSchema,
    immersiveTitle: z.string().trim().max(240).optional(),
    nextLabel: optionalControlLabelSchema,
    previousLabel: optionalControlLabelSchema,
    slideLabel: optionalControlLabelSchema,
    terminalCard: publicFeaturesWheelTerminalCardSchema.optional()
  })
  .passthrough()
  .superRefine((content, context) => {
    const seenIds = new Set<string>();
    content.cards_grid.forEach((card, index) => {
      if (seenIds.has(card.id)) {
        context.addIssue({
          code: "custom",
          message: "Showcase card identifiers must be unique.",
          path: ["cards_grid", index, "id"]
        });
      }
      seenIds.add(card.id);
    });
  });

export type PublicHomeHeroConfig = z.infer<typeof publicHomeHeroConfigSchema>;
export type PublicHomeBlogListingConfig = z.infer<typeof publicHomeBlogListingConfigSchema>;
export type PublicHomeFaqAccordionConfig = z.infer<typeof publicHomeFaqAccordionConfigSchema>;
export type PublicFeaturesWheelV2Config = z.infer<typeof publicFeaturesWheelV2ConfigSchema>;
export type PublicFeaturesWheelTerminalCard = z.infer<typeof publicFeaturesWheelTerminalCardSchema>;
export type PublicIntegrationIconKey = z.infer<typeof publicIntegrationIconKeySchema>;
export type PublicIntegrationItem = z.infer<typeof publicIntegrationItemSchema>;
export type PublicIntegrationsContent = z.infer<typeof publicIntegrationsContentSchema>;
export type PublicPlatformCapabilityCard = z.infer<typeof publicPlatformCapabilityCardSchema>;
export type PublicPlatformCapabilitiesContent = z.infer<
  typeof publicPlatformCapabilitiesContentSchema
>;
export type PublicShowcaseSliderConfig = z.infer<typeof publicShowcaseSliderConfigSchema>;
export type PublicShowcaseSliderCard = z.infer<typeof publicShowcaseSliderCardSchema>;
export type PublicShowcaseSliderContent = z.infer<typeof publicShowcaseSliderContentSchema>;
export type PublicSolutionTabItem = z.infer<typeof publicSolutionTabItemSchema>;
export type PublicSolutionTabSlide = z.infer<typeof publicSolutionTabSlideSchema>;
export type PublicSolutionTabsConfig = z.infer<typeof publicSolutionTabsConfigSchema>;
export type PublicSolutionTabsContent = z.infer<typeof publicSolutionTabsContentSchema>;
export type PublicSolutionTabTone = z.infer<typeof publicSolutionTabToneSchema>;
