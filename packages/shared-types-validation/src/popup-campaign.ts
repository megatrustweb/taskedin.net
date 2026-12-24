import { z } from "zod";

import {
  parsePersistedPopupContactLocalizedContent,
  popupContactLocalizedContentSchema,
  popupOfferLocalizedContentSchema,
  popupPlainLabelSchema
} from "./popup-campaign-content.ts";
import { publicCtaExternalLinkKeySchema, publicCtaPageIdSchema } from "./public-cta.ts";
import {
  isLibraryRasterUrl,
  publicCanonicalUrlSchema,
  publicCtaInternalUrlSchema,
  publicHttpUrlSchema,
  publicSamePageAnchorSchema
} from "./public-url.ts";
import {
  publicImageRevisionSchema,
  publicMediaVariantMimeTypeSchema,
  publicMediaVariantSchema
} from "./public-media.ts";

const stableIdentifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "A stable identifier is required.");

const popupNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");

export const popupCampaignStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);
export const popupCampaignKindSchema = z.enum(["OFFER", "CONTACT_FORM"]);
export const popupTargetModeSchema = z.enum(["ALL_PAGES", "SELECTED_PAGES"]);

export const popupCtaDestinationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("page"), pageId: publicCtaPageIdSchema }).strict(),
  z
    .object({ kind: z.literal("external"), externalLinkKey: publicCtaExternalLinkKeySchema })
    .strict(),
  z
    .object({
      kind: z.literal("url"),
      url: z.union([publicCtaInternalUrlSchema, publicHttpUrlSchema])
    })
    .strict()
]);

export const popupTriggerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("DELAY") }).strict(),
  z.object({ type: z.literal("SCROLL"), percent: z.number().int().min(1).max(100) }).strict()
]);

export type PopupTrigger = z.infer<typeof popupTriggerSchema>;

export const popupCampaignConfigSchema = z
  .object({
    trigger: popupTriggerSchema.optional(),
    destination: popupCtaDestinationSchema.nullable().default(null),
    openInNewTab: z.boolean().default(false),
    closeOnBackdrop: z.literal(true).default(true),
    closeOnEscape: z.literal(true).default(true)
  })
  .strict();

const nullableMediaIdSchema = stableIdentifierSchema.nullable().default(null);

const popupCampaignWriteBaseShape = {
  nameAr: popupNameSchema,
  nameEn: popupNameSchema,
  targetMode: popupTargetModeSchema.default("ALL_PAGES"),
  targetPageIds: z.array(publicCtaPageIdSchema).max(10_000).default([]),
  priority: z.number().int().min(0).max(1000).default(0),
  delayMs: z.number().int().min(0).max(60_000).default(3000),
  config: popupCampaignConfigSchema,
  sharedMediaId: nullableMediaIdSchema,
  mediaIdAr: nullableMediaIdSchema,
  mediaIdEn: nullableMediaIdSchema
};

const popupOfferWriteSchema = z
  .object({
    ...popupCampaignWriteBaseShape,
    kind: z.literal("OFFER"),
    contentAr: popupOfferLocalizedContentSchema,
    contentEn: popupOfferLocalizedContentSchema
  })
  .strict();

const popupContactWriteSchema = z
  .object({
    ...popupCampaignWriteBaseShape,
    kind: z.literal("CONTACT_FORM"),
    contentAr: popupContactLocalizedContentSchema,
    contentEn: popupContactLocalizedContentSchema
  })
  .strict();

const popupCampaignWriteUnionSchema = z
  .discriminatedUnion("kind", [popupOfferWriteSchema, popupContactWriteSchema])
  .superRefine((campaign, context) => {
    const uniqueTargetIds = new Set(campaign.targetPageIds);
    if (uniqueTargetIds.size !== campaign.targetPageIds.length) {
      context.addIssue({
        code: "custom",
        path: ["targetPageIds"],
        message: "Target Page identifiers must be unique."
      });
    }
    if (campaign.targetMode === "ALL_PAGES" && campaign.targetPageIds.length > 0) {
      context.addIssue({
        code: "custom",
        path: ["targetPageIds"],
        message: "All-Pages targeting cannot contain selected Page identifiers."
      });
    }

    if (campaign.kind === "OFFER") {
      const arabicIds = campaign.contentAr.benefits.map((benefit) => benefit.id);
      const englishIds = campaign.contentEn.benefits.map((benefit) => benefit.id);
      if (
        arabicIds.length !== englishIds.length ||
        arabicIds.some((id, index) => englishIds[index] !== id)
      ) {
        context.addIssue({
          code: "custom",
          path: ["contentEn", "benefits"],
          message: "Arabic and English benefit identifiers and ordering must match."
        });
      }

      const hasDestination = campaign.config.destination !== null;
      for (const [field, label] of [
        ["contentAr", campaign.contentAr.ctaLabel],
        ["contentEn", campaign.contentEn.ctaLabel]
      ] as const) {
        if (hasDestination !== Boolean(label)) {
          context.addIssue({
            code: "custom",
            path: [field, "ctaLabel"],
            message: hasDestination
              ? "A localized CTA label is required when a destination exists."
              : "CTA labels must be empty when no destination exists."
          });
        }
      }
    } else {
      if (campaign.config.destination !== null) {
        context.addIssue({
          code: "custom",
          path: ["config", "destination"],
          message: "Contact-form popups cannot define a CTA destination."
        });
      }
      if (campaign.config.openInNewTab) {
        context.addIssue({
          code: "custom",
          path: ["config", "openInNewTab"],
          message: "Contact-form popups cannot open a CTA in a new tab."
        });
      }
    }

    for (const [field, resolvesImage, alt] of [
      [
        "contentAr",
        Boolean(campaign.mediaIdAr ?? campaign.sharedMediaId),
        campaign.contentAr.imageAlt
      ],
      [
        "contentEn",
        Boolean(campaign.mediaIdEn ?? campaign.sharedMediaId),
        campaign.contentEn.imageAlt
      ]
    ] as const) {
      if (resolvesImage && !alt) {
        context.addIssue({
          code: "custom",
          path: [field, "imageAlt"],
          message: "Localized image alt text is required when an image resolves."
        });
      }
    }
  });

export const popupCampaignWriteSchema = z.preprocess((value) => {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ("kind" in value && value.kind !== undefined)
  ) {
    return value;
  }
  return { ...(value as Record<string, unknown>), kind: "OFFER" };
}, popupCampaignWriteUnionSchema);

export const popupCampaignPersistedWriteSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  if (record.kind !== "CONTACT_FORM") return value;
  try {
    return {
      ...record,
      contentAr: parsePersistedPopupContactLocalizedContent(record.contentAr, "ar"),
      contentEn: parsePersistedPopupContactLocalizedContent(record.contentEn, "en")
    };
  } catch {
    return value;
  }
}, popupCampaignWriteSchema);

const publicPopupCtaSchema = z
  .object({
    href: z.union([publicCanonicalUrlSchema, publicSamePageAnchorSchema]),
    openInNewTab: z.boolean()
  })
  .strict();

const publicPopupMediaSchema = z
  .object({
    id: stableIdentifierSchema,
    url: publicCanonicalUrlSchema,
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif", "image/svg+xml"]),
    imageRevision: publicImageRevisionSchema.optional(),
    width: z.number().int().min(1).max(16_384).optional(),
    height: z.number().int().min(1).max(16_384).optional(),
    altText: popupPlainLabelSchema(500).min(1),
    variants: z.array(publicMediaVariantSchema).max(10).default([])
  })
  .strict()
  .superRefine((media, context) => {
    if ((media.width === undefined) !== (media.height === undefined)) {
      context.addIssue({
        code: "custom",
        path: [media.width === undefined ? "width" : "height"],
        message: "Popup media width and height must be provided together."
      });
    }
  });

const publicPopupCampaignBaseShape = {
  trigger: popupTriggerSchema.optional(),
  id: stableIdentifierSchema,
  publicRevision: z.number().int().positive(),
  delayMs: z.number().int().min(0).max(60_000),
  media: publicPopupMediaSchema
};

const publicBenefitImageSchema = z
  .strictObject({
    id: stableIdentifierSchema,
    url: publicCanonicalUrlSchema,
    variant: publicMediaVariantSchema.optional(),
    mimeType: publicMediaVariantMimeTypeSchema.optional(),
    imageRevision: publicImageRevisionSchema.optional()
  })
  .refine(
    ({ url, mimeType, imageRevision, variant }) =>
      mimeType === undefined
        ? imageRevision === undefined
        : !variant && imageRevision !== undefined && isLibraryRasterUrl(url, mimeType),
    "Versioned benefit artwork requires a matching library image."
  );

const publicOfferPopupCampaignSchema = z
  .object({
    ...publicPopupCampaignBaseShape,
    kind: z.literal("OFFER"),
    content: popupOfferLocalizedContentSchema,
    benefitImages: z.array(publicBenefitImageSchema).max(8).optional(),
    cta: publicPopupCtaSchema.nullable()
  })
  .strict();

const publicContactPopupCampaignSchema = z
  .object({
    ...publicPopupCampaignBaseShape,
    kind: z.literal("CONTACT_FORM"),
    content: popupContactLocalizedContentSchema,
    cta: z.null()
  })
  .strict();

export const publicPopupCampaignSchema = z
  .discriminatedUnion("kind", [publicOfferPopupCampaignSchema, publicContactPopupCampaignSchema])
  .superRefine((campaign, context) => {
    if (campaign.kind === "OFFER" && campaign.benefitImages) {
      const selected = new Set(campaign.content.benefits.map((benefit) => benefit.iconMediaId));
      for (const image of campaign.benefitImages) {
        if (!selected.delete(image.id))
          context.addIssue({
            code: "custom",
            path: ["benefitImages"],
            message: "Only referenced benefit images are allowed."
          });
      }
    }
    if (campaign.kind === "OFFER" && Boolean(campaign.cta) !== Boolean(campaign.content.ctaLabel)) {
      context.addIssue({
        code: "custom",
        path: ["content", "ctaLabel"],
        message: campaign.cta
          ? "A CTA label is required when a public destination exists."
          : "The CTA label must be empty when no public destination exists."
      });
    }
    if (campaign.media.altText !== campaign.content.imageAlt) {
      context.addIssue({
        code: "custom",
        path: ["media", "altText"],
        message: "Public popup media alt text must match localized campaign content."
      });
    }
  });

export type PopupCampaignStatus = z.infer<typeof popupCampaignStatusSchema>;
export type PopupCampaignKind = z.infer<typeof popupCampaignKindSchema>;
export type PopupTargetMode = z.infer<typeof popupTargetModeSchema>;
export type PopupCtaDestination = z.infer<typeof popupCtaDestinationSchema>;
export type PopupCampaignConfig = z.infer<typeof popupCampaignConfigSchema>;
export type PopupCampaignWrite = z.infer<typeof popupCampaignWriteSchema>;
export type PublicPopupCampaign = z.infer<typeof publicPopupCampaignSchema>;

export {
  parsePersistedPopupContactLocalizedContent,
  popupCampaignLocalizedContentSchema,
  popupContactLocalizedContentSchema,
  popupOfferLocalizedContentSchema
} from "./popup-campaign-content.ts";
export type {
  PopupCampaignLocalizedContent,
  PopupContactLocalizedContent,
  PopupOfferLocalizedContent
} from "./popup-campaign-content.ts";
