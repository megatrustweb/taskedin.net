import { BadRequestException } from "@nestjs/common";
import { Prisma, type PricingPlan } from "@taskedin/database/client";
import {
  MAX_PUBLISHED_PRICING_PLANS,
  pricingCurrencyCodeSchema,
  pricingPlanDetailsV1Schema,
  type PricingType
} from "@taskedin/shared-types-validation";
import { mediaSelect, toPublicMedia } from "../../public/public-media.js";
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
  const iconIds = [
    ...new Set(
      featuresJson.features.flatMap((item) => (item.iconMediaId ? [item.iconMediaId] : []))
    )
  ];
  if (iconIds.length) {
    await tx.$queryRaw(
      Prisma.sql`SELECT "id" FROM "MediaFile" WHERE "id" IN (${Prisma.join(iconIds)}) ORDER BY "id" FOR SHARE`
    );
    const files = await tx.mediaFile.findMany({
      where: { id: { in: iconIds }, deletedAt: null },
      select: mediaSelect()
    });
    if (
      files.length !== iconIds.length ||
      files.some((file) => !toPublicMedia(file)?.mimeType.startsWith("image/"))
    ) {
      throw new BadRequestException("Choose a valid plan feature image from the Media Library.");
    }
  }
  const amounts = priceFields(pricingType, published, dto, previous);
  if (published && previous?.status !== "PUBLISHED") {
    const count = await tx.pricingPlan.count({ where: { status: "PUBLISHED" } });
    if (count >= MAX_PUBLISHED_PRICING_PLANS) {
      throw new BadRequestException(
        `Pricing supports at most ${MAX_PUBLISHED_PRICING_PLANS} published plans.`
      );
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
  const showTrialButton = dto.showTrialButton ?? previous?.showTrialButton ?? !previous;
  const trial = isQuote && showTrialButton;
  // Quote trials and priced subscriptions use the same columns, with different meanings.
  const changedAction = previous && isQuote !== (previous.pricingType === "REQUEST_QUOTE");
  let ctaExternalLinkKey = dto.ctaExternalLinkKey;
  if (ctaExternalLinkKey === undefined) {
    if (changedAction) ctaExternalLinkKey = null;
    if (!previous && isQuote && dto.showTrialButton === undefined)
      ctaExternalLinkKey = "free_trial";
  }
  const destination =
    ctaExternalLinkKey === undefined ? previous?.ctaExternalLinkKey : ctaExternalLinkKey;
  if (!isQuote && featuresJson.ctaContactPage && destination) {
    throw new BadRequestException("Choose either the Contact page or a managed external link.");
  }
  if (trial && !destination) {
    throw new BadRequestException("The trial button needs a managed external link.");
  }
  const secondary = !isQuote && featuresJson.trialExternalLinkKey;
  if (secondary && secondary !== destination) {
    const link = await tx.externalLink.findUnique({
      where: { key: secondary },
      select: { status: true, url: true }
    });
    if (!link || (published && showTrialButton && (link.status !== "ACTIVE" || !link.url))) {
      throw new BadRequestException("Select an available managed secondary link.");
    }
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
    showTrialButton,
    isMostPopular: dto.isMostPopular,
    ordering: dto.ordering,
    ctaLabelAr: changedAction ? (dto.ctaLabelAr ?? null) : dto.ctaLabelAr,
    ctaLabelEn: changedAction ? (dto.ctaLabelEn ?? null) : dto.ctaLabelEn,
    ctaExternalLinkKey,
    featuresJson,
    status: dto.status
  } satisfies Prisma.PricingPlanUncheckedCreateInput;
}
