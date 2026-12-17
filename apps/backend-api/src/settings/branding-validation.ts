import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { mediaSelect, toPublicMedia } from "../public/public-media.js";
import type { UpdateBrandingSettingsDto } from "./dto/settings.dto.js";

export async function validateBranding(
  tx: Prisma.TransactionClient,
  fields: UpdateBrandingSettingsDto
) {
  const fail = () => {
    throw new BadRequestException("Invalid brand settings or unavailable media.");
  };
  for (const value of [
    fields.primaryColor,
    fields.secondaryColor,
    fields.backgroundColor,
    fields.accentColor,
    fields.textColor
  ]) {
    if (value != null && !/^#[0-9a-fA-F]{6}$/.test(value)) fail();
  }
  if (
    fields.buttonRadius != null &&
    !/^(?:[0-9]|[1-5][0-9]|6[0-4])(?:px)?$/.test(fields.buttonRadius)
  )
    fail();
  if (
    fields.fontFamily != null &&
    !["Inter", "Montserrat Alternates", "inter", "montserratAlternates"].includes(fields.fontFamily)
  )
    fail();
  if (fields.brandSlug != null && !/^[a-zA-Z0-9_-]{1,100}$/.test(fields.brandSlug)) fail();
  for (const name of [fields.brandNameAr, fields.brandNameEn]) {
    if (name != null && (name.length > 100 || /[<>]/.test(name))) fail();
  }
  for (const text of [fields.brandShortDescriptionAr, fields.brandShortDescriptionEn]) {
    if (text != null && text.length > 5000) fail();
  }
  const ids = [
    fields.primaryLogoMediaId,
    fields.secondaryLogoMediaId,
    fields.lightLogoMediaId,
    fields.darkLogoMediaId,
    fields.faviconMediaId,
    fields.defaultOgImageMediaId,
    fields.companyProfileMediaId
  ].filter((id): id is string => id != null);
  if (!ids.length) return;
  const assets = await tx.mediaFile.findMany({
    where: { id: { in: ids }, deletedAt: null },
    select: { ...mediaSelect(), category: true }
  });
  for (const id of ids) {
    const row = assets.find((item) => item.id === id);
    if (!row || !toPublicMedia(row)) return fail();
    if (id === fields.companyProfileMediaId) {
      if (row.mimeType !== "application/pdf" || !["PDF", "COMPANY_PROFILE"].includes(row.category))
        fail();
    } else if (!row.mimeType.startsWith("image/")) fail();
  }
}
