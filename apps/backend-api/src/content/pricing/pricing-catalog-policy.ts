import { BadRequestException, ConflictException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  pricingComparisonValuesV1Schema,
  resolvePricingComparisonValues
} from "@taskedin/shared-types-validation";
import { toPublicMedia } from "../../public/public-media.js";
import type { PricingComparisonRowDto, PricingModuleDto } from "./pricing.dto.js";

export async function moduleData(tx: Prisma.TransactionClient, dto: PricingModuleDto) {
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
    tooltipAr: dto.tooltipAr,
    tooltipEn: dto.tooltipEn,
    ordering: dto.ordering
  };
}

export async function guardModuleRemoval(tx: Prisma.TransactionClient, id: string) {
  // Coordinate with the FK key-share lock held by new plan memberships.
  await tx.$queryRaw`SELECT id FROM "PricingModule" WHERE id = ${id} FOR UPDATE`;
  const plans = await tx.pricingPlan.findMany({
    where: { modules: { some: { pricingModuleId: id } } },
    select: { id: true, nameAr: true, nameEn: true },
    orderBy: { ordering: "asc" }
  });
  if (plans.length) {
    throw new ConflictException({
      code: "PRICING_MODULE_IN_USE",
      message: "Pricing module is used by one or more plans.",
      plans
    });
  }
}

export async function comparisonData(
  tx: Prisma.TransactionClient,
  dto: PricingComparisonRowDto,
  saved?: Prisma.JsonValue
) {
  const previous = saved ? resolvePricingComparisonValues(saved).data : undefined;
  const result = pricingComparisonValuesV1Schema.safeParse({
    version: 1,
    group: {
      key: dto.group ?? previous?.group.key,
      labelAr: dto.groupLabelAr ?? previous?.group.labelAr,
      labelEn: dto.groupLabelEn ?? previous?.group.labelEn,
      ordering: dto.groupOrdering ?? previous?.group.ordering ?? 0
    },
    tooltipAr: dto.tooltipAr === undefined ? previous?.tooltipAr : (dto.tooltipAr ?? undefined),
    tooltipEn: dto.tooltipEn === undefined ? previous?.tooltipEn : (dto.tooltipEn ?? undefined),
    cells: dto.values
  });
  if (!result.success) {
    throw new BadRequestException("Pricing comparison values do not match the supported schema.");
  }
  const keys = Object.keys(result.data.cells);
  if (keys.length) {
    const count = await tx.pricingPlan.count({ where: { key: { in: keys } } });
    if (count !== keys.length) {
      throw new BadRequestException("One or more comparison plans were not found.");
    }
  }
  return {
    labelAr: dto.labelAr,
    labelEn: dto.labelEn,
    values: result.data,
    ordering: dto.ordering
  };
}
