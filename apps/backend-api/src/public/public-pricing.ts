import type { Prisma } from "@taskedin/database/client";
import {
  MAX_PUBLISHED_PRICING_PLANS,
  publicPricingModuleSchema,
  resolvePricingComparisonValues,
  resolvePricingPlanDetails,
  type PublicMedia,
  type PublicPricingResponse
} from "@taskedin/shared-types-validation";
import type { PrismaService } from "../database/prisma.service.js";
import { pricingModuleUrl } from "./public-pricing-module-url.js";

function pricingPlanSelect() {
  return {
    id: true,
    key: true,
    nameAr: true,
    nameEn: true,
    descriptionAr: true,
    descriptionEn: true,
    pricingType: true,
    quoteTitleAr: true,
    quoteTitleEn: true,
    quoteDescriptionAr: true,
    quoteDescriptionEn: true,
    quoteButtonAr: true,
    quoteButtonEn: true,
    showTrialButton: true,
    monthlyPrice: true,
    yearlyPrice: true,
    monthlyPriceBeforeDiscount: true,
    yearlyPriceBeforeDiscount: true,
    currency: true,
    isMostPopular: true,
    ordering: true,
    ctaLabelAr: true,
    ctaLabelEn: true,
    ctaExternalLinkKey: true,
    featuresJson: true,
    modules: {
      orderBy: [{ pricingModule: { ordering: "asc" } }, { pricingModuleId: "asc" }],
      select: { pricingModule: { select: pricingModuleSelect() } }
    }
  } satisfies Prisma.PricingPlanSelect;
}

function pricingModuleSelect() {
  return {
    id: true,
    nameAr: true,
    nameEn: true,
    iconMediaId: true,
    iconKey: true,
    linkPage: { select: { id: true, status: true } },
    linkUrl: true,
    tooltipAr: true,
    tooltipEn: true,
    ordering: true
  } satisfies Prisma.PricingModuleSelect;
}

function pricingComparisonSelect() {
  return {
    id: true,
    labelAr: true,
    labelEn: true,
    values: true,
    ordering: true
  } satisfies Prisma.PricingComparisonRowSelect;
}

type PricingPlanRow = Prisma.PricingPlanGetPayload<{
  select: ReturnType<typeof pricingPlanSelect>;
}>;
type PricingModuleRow = Prisma.PricingModuleGetPayload<{
  select: ReturnType<typeof pricingModuleSelect>;
}>;
type PricingComparisonRow = Prisma.PricingComparisonRowGetPayload<{
  select: ReturnType<typeof pricingComparisonSelect>;
}>;

function projectPublicPricingPlan(row: PricingPlanRow) {
  const details = resolvePricingPlanDetails(row.featuresJson).data;
  if (!details) return null;
  // Only the two explicit numeric modes may disclose saved pricing.
  const priced = row.pricingType === "FIXED" || row.pricingType === "STARTING_FROM";
  if (priced && details.ctaContactPage && row.ctaExternalLinkKey) return null;
  const showTrialButton = row.showTrialButton === true;
  const includeCta = priced || showTrialButton;
  return {
    id: row.id,
    key: row.key,
    pricingType: priced ? row.pricingType : ("REQUEST_QUOTE" as const),
    quoteTitleAr: priced ? null : (row.quoteTitleAr ?? null),
    quoteTitleEn: priced ? null : (row.quoteTitleEn ?? null),
    quoteDescriptionAr: priced ? null : (row.quoteDescriptionAr ?? null),
    quoteDescriptionEn: priced ? null : (row.quoteDescriptionEn ?? null),
    quoteButtonAr: priced ? null : (row.quoteButtonAr ?? null),
    quoteButtonEn: priced ? null : (row.quoteButtonEn ?? null),
    showTrialButton,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    monthlyPrice: priced ? (row.monthlyPrice?.toString() ?? null) : null,
    yearlyPrice: priced ? (row.yearlyPrice?.toString() ?? null) : null,
    monthlyPriceBeforeDiscount: priced
      ? (row.monthlyPriceBeforeDiscount?.toString() ?? null)
      : null,
    yearlyPriceBeforeDiscount: priced ? (row.yearlyPriceBeforeDiscount?.toString() ?? null) : null,
    currency: priced ? row.currency : null,
    isMostPopular: row.isMostPopular,
    ordering: row.ordering,
    ctaLabelAr: includeCta ? row.ctaLabelAr : null,
    ctaLabelEn: includeCta ? row.ctaLabelEn : null,
    ctaExternalLinkKey: includeCta ? row.ctaExternalLinkKey : null,
    details: {
      version: details.version,
      features: details.features,
      limits: details.limits,
      ...(priced && details.ctaContactPage && { ctaContactPage: details.ctaContactPage }),
      ...(priced && showTrialButton && details.trialLabel && { trialLabel: details.trialLabel }),
      ...(priced &&
        showTrialButton &&
        details.trialExternalLinkKey && { trialExternalLinkKey: details.trialExternalLinkKey })
    },
    modules: row.modules.map(({ pricingModule }) => projectPublicPricingModule(pricingModule))
  };
}

function projectPublicPricingModule(row: PricingModuleRow) {
  // Older clients strictly validate this shape. Omit extensions on unchanged modules.
  const iconKey = publicPricingModuleSchema.shape.iconKey.safeParse(row.iconKey).data;
  const linkPageId = row.linkPage?.status === "PUBLISHED" ? row.linkPage.id : null;
  const linkUrl = row.linkPage ? null : pricingModuleUrl(row.linkUrl);
  return {
    id: row.id,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    iconMediaId: row.iconMediaId,
    ...(iconKey && { iconKey }),
    ...(linkPageId && { linkPageId }),
    ...(linkUrl && { linkUrl }),
    tooltipAr: row.tooltipAr,
    tooltipEn: row.tooltipEn,
    ordering: row.ordering
  };
}

function projectPublicPricingComparison(row: PricingComparisonRow, planKeys: ReadonlySet<string>) {
  const values = resolvePricingComparisonValues(row.values).data;
  if (!values) return null;
  return {
    id: row.id,
    labelAr: row.labelAr,
    labelEn: row.labelEn,
    ordering: row.ordering,
    values: {
      ...values,
      cells: Object.fromEntries(Object.entries(values.cells).filter(([key]) => planKeys.has(key)))
    }
  };
}

export async function loadPublicPricing(
  prisma: Pick<PrismaService, "pricingPlan" | "pricingModule" | "pricingComparisonRow">,
  loadMedia: (ids: string[]) => Promise<PublicMedia[]>
): Promise<PublicPricingResponse> {
  const [plans, modules, comparisonRows] = await Promise.all([
    prisma.pricingPlan.findMany({
      where: { status: "PUBLISHED" },
      select: pricingPlanSelect(),
      orderBy: [{ ordering: "asc" }, { id: "asc" }],
      take: MAX_PUBLISHED_PRICING_PLANS
    }),
    prisma.pricingModule.findMany({
      select: pricingModuleSelect(),
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    }),
    prisma.pricingComparisonRow.findMany({
      select: pricingComparisonSelect(),
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    })
  ]);
  const publicPlans = plans.map(projectPublicPricingPlan).filter((plan) => plan !== null);
  const publicModules = modules.map(projectPublicPricingModule);
  const planKeys = new Set(publicPlans.map((plan) => plan.key));
  const publicComparisonRows = comparisonRows
    .map((row) => projectPublicPricingComparison(row, planKeys))
    .filter((row) => row !== null);
  const mediaIds = [
    ...publicModules.map((pricingModule) => pricingModule.iconMediaId),
    ...publicPlans.flatMap((plan) => plan.details.features.map((feature) => feature.iconMediaId))
  ].filter((mediaId): mediaId is string => Boolean(mediaId));
  return {
    plans: publicPlans,
    modules: publicModules,
    comparisonRows: publicComparisonRows,
    media: (await loadMedia([...new Set(mediaIds)])).filter((item) =>
      item.mimeType.startsWith("image/")
    )
  };
}
