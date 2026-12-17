import { BadRequestException } from "@nestjs/common";
import { Prisma, type PricingPlan } from "@taskedin/database/client";
import {
  pricingCurrencyCodeSchema,
  pricingPlanDetailsV1Schema,
  type PricingType
} from "@taskedin/shared-types-validation";
import type { PricingPlanDto } from "./pricing.dto.js";

type PlanAmount = string | Prisma.Decimal | null | undefined;

function checkAmount(price: PlanAmount, before: PlanAmount, published: boolean) {
  if (price == null) {
    if (published || before != null) {
      throw new BadRequestException("A price is required for each billing period.");
    }
    return;
  }
  const value = new Prisma.Decimal(price);
  if (value.isNegative() || (before != null && value.gt(before))) {
    throw new BadRequestException("Check the current and original plan prices.");
  }
}

function priceFields(
  type: PricingType,
  published: boolean,
  dto: PricingPlanDto,
  previous?: PricingPlan
) {
  // Do not overwrite saved amounts when the editor hides or clears its numeric fields.
  if (type === "REQUEST_QUOTE") return {};
  const currency = dto.currency === undefined ? previous?.currency : dto.currency;
  if (published && !pricingCurrencyCodeSchema.safeParse(currency).success) {
    throw new BadRequestException("Published prices must have a currency.");
  }

  for (const period of ["monthly", "yearly"] as const) {
    const current = `${period}Price` as const;
    const before = `${period}PriceBeforeDiscount` as const;
    checkAmount(
      dto[current] === undefined ? previous?.[current] : dto[current],
      dto[before] === undefined ? previous?.[before] : dto[before],
      published
    );
  }
  return {
    monthlyPrice: dto.monthlyPrice,
    yearlyPrice: dto.yearlyPrice,
    monthlyPriceBeforeDiscount: dto.monthlyPriceBeforeDiscount,
    yearlyPriceBeforeDiscount: dto.yearlyPriceBeforeDiscount,
    currency: dto.currency
  };
}

function resolveDetails(input: unknown) {
  const parsed = pricingPlanDetailsV1Schema.safeParse(input);
  if (!parsed.success) {
    throw new BadRequestException("Pricing plan details do not match the supported schema.");
  }
  return parsed.data;
}

export async function preparePlan(
  tx: Prisma.TransactionClient,
  dto: PricingPlanDto,
  previous?: PricingPlan
) {
  const key = dto.key ?? previous?.key;
  if (!key) throw new BadRequestException("A stable pricing plan key is required.");
  if (previous && key !== previous.key) {
    throw new BadRequestException("A pricing plan key cannot be changed after creation.");
  }
  const pricingType = dto.pricingType ?? previous?.pricingType ?? "REQUEST_QUOTE";
  const published = (dto.status ?? previous?.status) === "PUBLISHED";
  const featuresJson = resolveDetails(
    dto.featuresJson === undefined ? previous?.featuresJson : dto.featuresJson
  );
  const amounts = priceFields(pricingType, published, dto, previous);
  if (published && previous?.status !== "PUBLISHED") {
    const count = await tx.pricingPlan.count({ where: { status: "PUBLISHED" } });
    if (count >= 3) {
      throw new BadRequestException("Pricing supports at most three published plans.");
    }
  }
  const moduleIds = dto.moduleIds;
  if (moduleIds?.length) {
    const count = await tx.pricingModule.count({ where: { id: { in: moduleIds } } });
    if (count !== moduleIds.length) {
      throw new BadRequestException("One or more selected pricing modules were not found.");
    }
  }
  const isQuote = pricingType === "REQUEST_QUOTE";
  const requestId =
    dto.quoteRequestTypeId === undefined ? previous?.quoteRequestTypeId : dto.quoteRequestTypeId;
  if ((requestId && requestId !== previous?.quoteRequestTypeId) || (published && isQuote)) {
    const active = await tx.requestType.findFirst({
      where: { isActive: true, ...(requestId ? { id: requestId } : { key: "pricing_quote" }) },
      select: { id: true }
    });
    if (!active) throw new BadRequestException("Select an active quote request type.");
  }
  const trial = isQuote && (dto.showTrialButton ?? previous?.showTrialButton ?? false);
  const destination =
    dto.ctaExternalLinkKey === undefined ? previous?.ctaExternalLinkKey : dto.ctaExternalLinkKey;
  if (trial && !destination) {
    throw new BadRequestException("The trial button needs a managed external link.");
  }
  const active = published && (!isQuote || trial);
  if (destination && (destination !== previous?.ctaExternalLinkKey || active)) {
    const link = await tx.externalLink.findUnique({
      where: { key: destination },
      select: { status: true, url: true }
    });
    if (!link || (active && (link.status !== "ACTIVE" || !link.url))) {
      throw new BadRequestException("Select an available managed pricing destination.");
    }
  }
  return {
    key,
    pricingType,
    ...amounts,
    nameAr: dto.nameAr,
    nameEn: dto.nameEn,
    descriptionAr: dto.descriptionAr,
    descriptionEn: dto.descriptionEn,
    quoteTitleAr: dto.quoteTitleAr,
    quoteTitleEn: dto.quoteTitleEn,
    quoteDescriptionAr: dto.quoteDescriptionAr,
    quoteDescriptionEn: dto.quoteDescriptionEn,
    quoteButtonAr: dto.quoteButtonAr,
    quoteButtonEn: dto.quoteButtonEn,
    quoteRequestTypeId: dto.quoteRequestTypeId,
    showTrialButton: dto.showTrialButton,
    isMostPopular: dto.isMostPopular,
    ordering: dto.ordering,
    ctaLabelAr: dto.ctaLabelAr,
    ctaLabelEn: dto.ctaLabelEn,
    ctaExternalLinkKey: dto.ctaExternalLinkKey,
    featuresJson,
    status: dto.status
  } satisfies Prisma.PricingPlanUncheckedCreateInput;
}
