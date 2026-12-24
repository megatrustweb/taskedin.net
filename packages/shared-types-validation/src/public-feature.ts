import { z } from "zod";
import { blockIconKeys } from "./block-icons.ts";

export const publicFeatureIconKeys = [
  "layers",
  "settings",
  "check-square",
  "clipboard-list",
  "target",
  "calendar-check",
  "message-square",
  "bar-chart-2",
  "activity",
  "users",
  "shield",
  "globe",
  "sliders",
  "lock",
  "server"
] as const;

// Keep the legacy order above for existing seeds and default icon selection.
export const publicFeatureIconKeySchema = z.enum(blockIconKeys);
export type PublicFeatureIconKey = z.infer<typeof publicFeatureIconKeySchema>;

export const featureDirectoryFields = [
  "showCardIcon",
  "showCardTitle",
  "showCardCategory",
  "showCardDescription",
  "showCardImage",
  "showCardButton"
] as const;
export type FeatureDirectoryDisplay = Record<(typeof featureDirectoryFields)[number], boolean>;

// Cards and category artwork use the same managed icon gallery.
export const featureCategoryIconKeys = blockIconKeys;
export const featureCategoryIconKeySchema = z.enum(featureCategoryIconKeys);
export const publicFeatureCategorySchema = z
  .object({
    id: z.string().min(1),
    nameAr: z.string(),
    nameEn: z.string(),
    slugAr: z.string(),
    slugEn: z.string(),
    descriptionAr: z.string().nullish(),
    descriptionEn: z.string().nullish(),
    imageMediaId: z.uuid().nullish(),
    iconMediaId: z.uuid().nullish(),
    iconKey: featureCategoryIconKeySchema.default("layers")
  })
  .strict();
export type PublicFeatureCategory = z.infer<typeof publicFeatureCategorySchema>;
