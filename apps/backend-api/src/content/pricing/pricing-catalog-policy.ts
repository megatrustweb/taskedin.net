import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { publicPricingModuleSchema } from "@taskedin/shared-types-validation";
import { toPublicMedia } from "../../public/public-media.js";
import { pricingModuleUrl } from "../../public/public-pricing-module-url.js";
import type { PricingModuleDto } from "./pricing.dto.js";

export async function moduleData(tx: Prisma.TransactionClient, dto: PricingModuleDto) {
  if (!publicPricingModuleSchema.shape.iconKey.safeParse(dto.iconKey).success) {
    throw new BadRequestException("Choose an icon from the gallery.");
  }
  if (dto.linkPageId != null && dto.linkUrl != null) {
    throw new BadRequestException("Choose only one module destination.");
  }
  if (dto.linkUrl != null && !pricingModuleUrl(dto.linkUrl)) {
    throw new BadRequestException("Choose a valid HTTP or HTTPS module destination.");
  }
  if (dto.linkPageId != null) {
    const page = await tx.page.findFirst({
      where: { id: dto.linkPageId, status: "PUBLISHED" },
      select: { id: true }
    });
    if (!page) throw new BadRequestException("Choose a published page.");
  }
  if (dto.iconMediaId) {
    await tx.$queryRaw`SELECT id FROM "MediaFile" WHERE id = ${dto.iconMediaId} FOR SHARE`;
    const file = await tx.mediaFile.findFirst({
      where: { id: dto.iconMediaId, deletedAt: null },
      select: {
        id: true,
        mimeType: true,
        publicUrl: true,
        altTextAr: true,
        altTextEn: true
      }
    });
    if (!toPublicMedia(file)?.mimeType.startsWith("image/")) {
      throw new BadRequestException("Choose a published image from the Media Library.");
    }
  }
  return {
    nameAr: dto.nameAr,
    nameEn: dto.nameEn,
    iconMediaId: dto.iconMediaId,
    iconKey: dto.iconKey,
    linkPageId: dto.linkUrl ? null : dto.linkPageId,
    linkUrl: dto.linkPageId ? null : dto.linkUrl,
    tooltipAr: dto.tooltipAr,
    tooltipEn: dto.tooltipEn,
    ordering: dto.ordering
  };
}
