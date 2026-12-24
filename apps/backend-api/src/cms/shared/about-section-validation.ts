import { capabilityColors, publicIntegrationIconKeys } from "@taskedin/shared-types-validation";
import { z } from "zod";

const reference = z.string().trim().min(1).max(160);

const hexColor = z.string().regex(/^#[a-f0-9]{6}$/i);
const iconFields = {
  id: reference.optional(),
  iconKey: z.enum(publicIntegrationIconKeys).optional(),
  iconMediaId: reference.optional(),
  iconColor: hexColor.optional()
};
export const aboutStoryIcons = z.object({
  bullets: z.array(z.union([z.object(iconFields), z.string().transform(() => ({}))])).optional()
});
const galleryIcon = z.object({ id: reference.optional(), iconKey: iconFields.iconKey });
export const aboutPrincipleEffects = z.object({
  cards_grid: z
    .array(z.object({ id: reference.optional(), showBorderGlow: z.boolean().optional() }))
    .optional()
});
export const aboutReasonIcons = z.object({ cards_grid: z.array(galleryIcon).optional() });
const badgeIcon = galleryIcon.extend({
  iconMediaId: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/)
    .optional()
});
export const aboutBadgeIcons = z.object({
  badges: z.array(z.union([badgeIcon, z.string().transform(() => ({}))])).optional()
});

export const aboutExamples = z.object({
  workspaceExamples: z.array(z.object({ id: reference, iconKey: iconFields.iconKey })).optional()
});
export const aboutCapabilitySettings = z.object({
  autoplay: z.boolean().optional(),
  pauseOnHover: z.boolean().optional(),
  pauseOnHold: z.boolean().optional(),
  loop: z.boolean().optional(),
  autoplayIntervalMs: z.number().int().min(3000).max(60000).optional()
});
export const aboutHeroContent = z.object({
  accents: z
    .array(
      z.strictObject({
        ...iconFields,
        id: reference,
        showBackground: z.boolean().optional(),
        backgroundColor: hexColor.optional()
      })
    )
    .max(5)
    .optional()
});

export const aboutCapabilityContent = z.object({
  cards_grid: z
    .array(
      z
        .object({
          id: reference.optional(),
          featurePageId: reference.optional(),
          featureCategoryId: reference.optional(),
          tone: z
            .union([
              z.enum(Object.keys(capabilityColors)),
              z.string().regex(/^#[a-f0-9]{6}$/i),
              z.literal("")
            ])
            .optional()
        })
        .refine((card) => !(card.featurePageId && card.featureCategoryId), {
          path: ["featureCategoryId"]
        })
    )
    .optional()
});
