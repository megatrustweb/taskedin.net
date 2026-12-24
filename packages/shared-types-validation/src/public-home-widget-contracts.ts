import { z } from "zod";

import { blockIconKeys } from "./block-icons.ts";
import { featureHighlightTones, publicSolutionTabTones } from "./home-tone-presets.ts";
import { deviceHeroGroups } from "./public-widget-presentation-values.ts";
import { parseManagedRotatingText } from "./managed-rotating-text.ts";
import {
  publicCtaExternalLinkKeySchema,
  publicCtaLabelSchema,
  publicCtaPageIdSchema
} from "./public-cta.ts";
import { publicCanonicalUrlSchema } from "./public-url.ts";
import { isTrustpilotProfileUrl } from "./public-url-sanitizers.ts";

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
    tone: z
      .union([z.enum(featureHighlightTones), z.string().regex(/^#[\da-f]{6}$/i)])
      .default("teal")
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

function featureHighlightsSchema(preset: "capabilityColumns" | "useCasesSlider") {
  const columns = preset === "capabilityColumns";
  // Backdrop Carousel has a separate palette and keeps its named tones only.
  const rows = z.array(
    columns
      ? publicPlatformCapabilityCardSchema
      : publicPlatformCapabilityCardSchema.safeExtend({
          tone: z.enum(featureHighlightTones).default("teal")
        })
  );
  return z
    .object({
      featureHighlights: (columns ? rows.max(6) : rows).default([])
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

export const publicPlatformCapabilitiesContentSchema = featureHighlightsSchema("capabilityColumns");
export const publicBackdropCarouselContentSchema = featureHighlightsSchema("useCasesSlider");

// Existing List Banners store one string per benefit. The editor upgrades these
// to localized rows with shared icon metadata on the first edit.
const inlineBenefits = z.array(
  z.union([
    z.string(),
    z.looseObject({
      id: z.string().regex(safeIdentifierPattern).optional(),
      label: z.string().max(240).optional(),
      iconColor: z
        .string()
        .regex(/^#[\da-f]{6}$/i)
        .optional(),
      iconKey: z.enum(blockIconKeys).optional(),
      iconMediaId: optionalMediaReferenceSchema
    })
  ])
);

export const publicDeviceHeroContentSchema = z.looseObject({
  benefits: inlineBenefits.max(3).optional(),
  heroNote: z.string().max(240).optional(),
  evidenceText: z.string().max(180).optional(),
  evidenceLogos: z
    .array(
      z.strictObject({
        id: z.string().regex(safeIdentifierPattern),
        fillCircle: z.boolean().optional(),
        mediaId: optionalMediaReferenceSchema
      })
    )
    .max(5)
    .optional(),
  trustpilotLabel: publicCtaLabelSchema.optional()
});

export const publicActionBannerContentSchema = z.looseObject({
  benefits: inlineBenefits.max(3).optional(),
  supportNote: z.string().max(240).optional()
});

export const publicListBannerContentSchema = z.looseObject({
  benefits: inlineBenefits.optional()
});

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
    mobileMediaId: optionalMediaReferenceSchema,
    showBenefits: z.boolean().optional(),
    showEvidence: z.boolean().optional(),
    evidenceStars: z.number().int().min(0).max(5).optional(),
    trustpilotFirst: z.boolean().optional(),
    heroGroupOrder: z
      .array(z.enum(deviceHeroGroups))
      .length(deviceHeroGroups.length)
      .refine((order) => new Set(order).size === deviceHeroGroups.length)
      .optional(),
    showTrustpilot: z.boolean().optional(),
    trustpilotStars: z.number().min(0).max(5).multipleOf(0.5).optional(),
    trustpilotUrl: z
      .string()
      .trim()
      .refine((value) => !value || isTrustpilotProfileUrl(value))
      .optional(),
    trustpilotExternalLinkKey: z.union([z.literal(""), publicCtaExternalLinkKeySchema]).optional()
  })
  .passthrough()
  .refine((config) => !config.trustpilotUrl || !config.trustpilotExternalLinkKey, {
    message: "Choose one Trustpilot profile destination.",
    path: ["trustpilotUrl"]
  })
  .transform((config) => {
    for (const field of retiredHeroMediaFields) delete config[field];
    delete config.trustpilotDemo;
    delete config.evidenceDemo;
    if (config.heroGroupOrder) delete config.trustpilotFirst;
    return config;
  });

export const publicHomeBlogListingConfigSchema = z
  .object({
    selectedBlogPostIds: z.array(z.string().uuid()).max(3).default([])
  })
  .passthrough();

export const listBannerIcons = ["check", "star", "arrow"] as const;
export const publicListBannerConfigSchema = z.looseObject({
  listIcon: z.enum(listBannerIcons).optional(),
  showListIcons: z.boolean().optional(),
  showNote: z.boolean().optional(),
  showPrimaryButton: z.boolean().optional(),
  showSecondaryButton: z.boolean().optional()
});

const carouselPlayback = {
  autoplay: z.boolean().optional(),
  pauseOnHover: z.boolean().optional(),
  pauseOnHold: z.boolean().optional(),
  autoplayIntervalMs: z.number().int().min(3_000).max(60_000).optional(),
  loop: z.boolean().optional()
};

export const publicBackdropCarouselConfigSchema = z.looseObject({
  ...carouselPlayback,
  showCardNumber: z.boolean().optional(),
  showCardDescription: z.boolean().optional(),
  showCardButton: z.boolean().optional(),
  showCounter: z.boolean().optional()
});

export const publicQuoteCarouselConfigSchema = z.looseObject({
  ...carouselPlayback,
  showQuoteTitle: z.boolean().optional(),
  showQuoteDescription: z.boolean().optional(),
  showName: z.boolean().optional(),
  showRating: z.boolean().optional(),
  showAvatar: z.boolean().optional(),
  showRole: z.boolean().optional()
});

// Keep each locale's original spelling, including Arabic decimal marks and digits.
export function parseQuoteRating(rating: string) {
  const normalized = rating
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[٫,]/, ".");
  return /^\d(?:\.\d{1,6})?$/.test(normalized) && Number(normalized) <= 5
    ? Number(normalized)
    : null;
}

export const publicQuoteRatingSchema = z
  .string()
  .trim()
  .max(8)
  .refine((rating) => !rating || parseQuoteRating(rating) !== null);

export const publicQuoteCarouselContentSchema = z.looseObject({
  testimonials: z
    .array(
      z.looseObject({
        id: z.string().regex(safeIdentifierPattern).optional(),
        mediaId: optionalMediaReferenceSchema,
        rating: publicQuoteRatingSchema.optional()
      })
    )
    .optional()
});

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
    ...carouselPlayback,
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

export { publicSolutionTabTones };
export { publicLogoTones, capabilityColors } from "./home-tone-presets.ts";

export const publicSolutionTabToneSchema = z.union([
  z.enum(publicSolutionTabTones),
  z.string().regex(/^#[0-9a-f]{6}$/i)
]);

export const publicSolutionTabsConfigSchema = z
  .object({
    ...carouselPlayback,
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
