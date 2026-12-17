import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { publicFeatureIconKeys } from "@taskedin/shared-types-validation";
import type { FeatureCardDetailsDto } from "./dto/content.dto.js";

export async function featureCardData(
  db: Pick<Prisma.TransactionClient, "mediaFile">,
  details: FeatureCardDetailsDto | undefined
) {
  const summaryAr = details?.summaryAr.trim() ?? "";
  const summaryEn = details?.summaryEn.trim() ?? "";
  if (details?.showOnIndex && (!summaryAr || !summaryEn)) {
    throw new BadRequestException(
      "Arabic and English summaries are required before showing a feature on the index."
    );
  }

  const imageIds = new Set(
    [details?.imageMediaId, details?.iconMediaId].filter((id): id is string => Boolean(id))
  );
  if (imageIds.size) {
    const count = await db.mediaFile.count({
      where: { id: { in: [...imageIds] }, deletedAt: null, mimeType: { startsWith: "image/" } }
    });
    if (count !== imageIds.size) {
      throw new BadRequestException({
        code: "FEATURE_CARD_IMAGE_UNAVAILABLE",
        message: "Choose images available in the Media Library for the feature card."
      });
    }
  }

  return {
    nameAr: details?.nameAr,
    nameEn: details?.nameEn,
    imageMediaId: details?.imageMediaId,
    iconMediaId: details?.iconMediaId,
    ctaLabelAr: details?.ctaLabelAr === undefined ? undefined : details.ctaLabelAr?.trim() || null,
    ctaLabelEn: details?.ctaLabelEn === undefined ? undefined : details.ctaLabelEn?.trim() || null,
    summaryAr,
    summaryEn,
    iconKey: details?.iconKey ?? publicFeatureIconKeys[0],
    showOnIndex: details?.showOnIndex ?? false
  };
}
