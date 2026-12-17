import { z } from "zod";

import type { PublicConfigResolution } from "./public-theme.ts";
import {
  publicCtaDestinationFieldShape,
  requireExactlyOnePublicCtaDestination
} from "./public-cta.ts";

const plainTextSchema = z
  .string()
  .max(500)
  .refine((value) => !/[<>]/.test(value), "Raw HTML is not allowed.");
const stableKeySchema = z.string().regex(/^[a-z][a-z0-9_]{0,79}$/);
const stableIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

export const localizedPublicTextSchema = z
  .object({
    ar: plainTextSchema,
    en: plainTextSchema
  })
  .strict();

const languageVisibilitySchema = z
  .object({
    ar: z.boolean().default(true),
    en: z.boolean().default(true)
  })
  .strict()
  .prefault({});

const headerActionSchema = z
  .object({
    id: stableIdSchema,
    label: localizedPublicTextSchema,
    ...publicCtaDestinationFieldShape,
    emphasis: z.enum(["primary", "secondary", "text"]).default("primary"),
    visibility: languageVisibilitySchema
  })
  .strict()
  .superRefine(requireExactlyOnePublicCtaDestination);

export const publicHeaderConfigSchema = z
  .object({
    version: z.literal(1).default(1),
    mode: z.literal("light").default("light"),
    bannerText: localizedPublicTextSchema.optional(),
    utilityText: localizedPublicTextSchema.optional(),
    actions: z.array(headerActionSchema).max(6).default([]),
    mobileMenuLabel: localizedPublicTextSchema.default({ ar: "القائمة", en: "Menu" })
  })
  .strict();

export type PublicHeaderConfig = z.infer<typeof publicHeaderConfigSchema>;

export const defaultPublicHeaderConfig: PublicHeaderConfig = publicHeaderConfigSchema.parse({});

export const publicNavigationMetadataSchema = z
  .object({
    version: z.literal(1).default(1),
    presentation: z.enum(["default", "megaMenu", "compact"]).default("default"),
    columns: z.number().int().min(1).max(4).optional(),
    featuredMediaId: stableIdSchema.optional(),
    iconMediaId: stableIdSchema.optional(),
    badge: localizedPublicTextSchema.optional()
  })
  .strict();

export type PublicNavigationMetadata = z.infer<typeof publicNavigationMetadataSchema>;

export const defaultPublicNavigationMetadata: PublicNavigationMetadata =
  publicNavigationMetadataSchema.parse({});

const footerNavigationItemSchema = z
  .object({
    id: stableIdSchema,
    label: localizedPublicTextSchema,
    navigationItemId: stableIdSchema
  })
  .strict();

const footerNavigationGroupSchema = z
  .object({
    id: stableIdSchema,
    title: localizedPublicTextSchema,
    items: z.array(footerNavigationItemSchema).max(24)
  })
  .strict();

const footerContactValueSchema = z
  .object({
    id: stableIdSchema,
    label: localizedPublicTextSchema,
    value: localizedPublicTextSchema
  })
  .strict();

const footerExternalLinkSchema = z
  .object({
    id: stableIdSchema,
    label: localizedPublicTextSchema,
    externalLinkKey: stableKeySchema,
    iconMediaId: stableIdSchema.optional()
  })
  .strict();

const companyProfileReferenceSchema = z
  .object({
    label: localizedPublicTextSchema,
    mediaId: stableIdSchema
  })
  .strict();

export const publicFooterContentSchema = z
  .object({
    version: z.literal(1).default(1),
    brandDescription: localizedPublicTextSchema.optional(),
    navigationGroups: z.array(footerNavigationGroupSchema).max(8).default([]),
    policyGroups: z.array(footerNavigationGroupSchema).max(4).default([]),
    contactValues: z.array(footerContactValueSchema).max(12).default([]),
    socialLinks: z.array(footerExternalLinkSchema).max(12).default([]),
    platformLinks: z.array(footerExternalLinkSchema).max(12).default([]),
    companyProfile: companyProfileReferenceSchema.optional()
  })
  .strict();

export type PublicFooterContent = z.infer<typeof publicFooterContentSchema>;

export const defaultPublicFooterContent: PublicFooterContent = publicFooterContentSchema.parse({});

function resolveWithDefault<T>(
  schema: z.ZodType<T>,
  input: unknown,
  fallback: T
): PublicConfigResolution<T> {
  const parsed = schema.safeParse(input);
  return parsed.success
    ? { data: parsed.data, issues: [] }
    : { data: fallback, issues: parsed.error.issues };
}

export function resolvePublicHeaderConfig(
  input: unknown
): PublicConfigResolution<PublicHeaderConfig> {
  return resolveWithDefault(publicHeaderConfigSchema, input, defaultPublicHeaderConfig);
}

export function resolvePublicNavigationMetadata(
  input: unknown
): PublicConfigResolution<PublicNavigationMetadata> {
  return resolveWithDefault(publicNavigationMetadataSchema, input, defaultPublicNavigationMetadata);
}

export function resolvePublicFooterContent(
  input: unknown
): PublicConfigResolution<PublicFooterContent> {
  return resolveWithDefault(publicFooterContentSchema, input, defaultPublicFooterContent);
}
