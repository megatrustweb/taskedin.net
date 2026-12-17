import type { BrandingSettings, BrandingUpdate } from "./types";

const editableFields = [
  "brandNameAr",
  "brandNameEn",
  "brandShortDescriptionAr",
  "brandShortDescriptionEn",
  "brandSlug",
  "primaryLogoMediaId",
  "secondaryLogoMediaId",
  "lightLogoMediaId",
  "darkLogoMediaId",
  "faviconMediaId",
  "defaultOgImageMediaId",
  "companyProfileMediaId",
  "primaryColor",
  "secondaryColor",
  "accentColor",
  "backgroundColor",
  "textColor",
  "fontFamily",
  "buttonRadius"
] as const satisfies readonly (keyof BrandingSettings)[];

// GET also contains staff identifiers and unrelated settings. Never echo the full record.
export function serializeBrandingUpdate(input: BrandingSettings | BrandingUpdate): BrandingUpdate {
  const record = "id" in input;
  const expectedUpdatedAt =
    "expectedUpdatedAt" in input ? input.expectedUpdatedAt : record ? input.updatedAt : undefined;
  const patch: BrandingUpdate = {};
  for (const field of editableFields) {
    if (input[field] !== undefined) patch[field] = input[field];
  }
  if (expectedUpdatedAt !== undefined) patch.expectedUpdatedAt = expectedUpdatedAt;
  if (expectedUpdatedAt && input.useLocalizedDescriptions === true)
    patch.useLocalizedDescriptions = true;
  if ((!record || "expectedUpdatedAt" in input) && input.headerConfig != null) {
    patch.headerConfig = input.headerConfig;
  }
  if (!record && input.themeConfig !== undefined) patch.themeConfig = input.themeConfig;
  return patch;
}
