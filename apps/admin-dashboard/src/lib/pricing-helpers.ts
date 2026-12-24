import {
  MAX_PUBLISHED_PRICING_PLANS,
  pricingCurrencyCodeSchema,
  type PricingType
} from "@taskedin/shared-types-validation";
import { createAdminTranslator, type AdminTranslator } from "../i18n/translator";

export interface PricingPlanSummary {
  id: string;
  key?: string;
  nameAr?: string;
  nameEn?: string;
  status: string;
  pricingType?: PricingType;
  isMostPopular?: boolean;
  monthlyPrice?: string | null;
  yearlyPrice?: string | null;
  monthlyPriceBeforeDiscount?: string | null;
  yearlyPriceBeforeDiscount?: string | null;
  currency?: string | null;
}

export function activePricingPlans(plans: PricingPlanSummary[]) {
  return plans.filter((plan) => plan.status === "PUBLISHED");
}

export function canPublishPricingPlan(
  plans: readonly Pick<PricingPlanSummary, "id" | "status">[],
  editingId?: string
) {
  const others = plans.filter((plan) => plan.id !== editingId && plan.status === "PUBLISHED");
  return others.length < MAX_PUBLISHED_PRICING_PLANS;
}

type PricingTranslator = Pick<AdminTranslator, "locale" | "number" | "t">;
const defaultPricingTranslator = createAdminTranslator("en");

export function pricingPlanCountWarning(
  plans: PricingPlanSummary[],
  translator: PricingTranslator = defaultPricingTranslator
) {
  const activeCount = activePricingPlans(plans).length;
  if (activeCount >= 1 && activeCount <= MAX_PUBLISHED_PRICING_PLANS) return null;
  return translator.t("pricing.readiness.planCount", {
    count: translator.number(activeCount)
  });
}

export function mostPopularWarning(
  plans: PricingPlanSummary[],
  translator: PricingTranslator = defaultPricingTranslator
) {
  const count = activePricingPlans(plans).filter((plan) => plan.isMostPopular).length;
  if (count === 1) return null;
  return translator.t("pricing.readiness.popularCount", {
    count: translator.number(count)
  });
}

function invalidDiscountPair(current?: string | null, before?: string | null) {
  if (!before) return false;
  if (!current) return true;
  const currentAmount = Number(current);
  const beforeAmount = Number(before);
  return (
    !Number.isFinite(currentAmount) ||
    !Number.isFinite(beforeAmount) ||
    beforeAmount < currentAmount
  );
}

export function pricingReadinessIssues(
  plans: PricingPlanSummary[],
  translator: PricingTranslator = defaultPricingTranslator
) {
  const issues = [
    pricingPlanCountWarning(plans, translator),
    mostPopularWarning(plans, translator)
  ].filter((issue): issue is string => Boolean(issue));
  for (const plan of activePricingPlans(plans)) {
    const label =
      (translator.locale === "ar" ? plan.nameAr?.trim() : plan.nameEn?.trim()) ||
      plan.nameEn?.trim() ||
      plan.nameAr?.trim() ||
      plan.key ||
      plan.id;
    if (!plan.key?.trim()) {
      issues.push(translator.t("pricing.readiness.missingKey", { plan: label }));
    }
    if (!plan.nameAr?.trim() || !plan.nameEn?.trim()) {
      issues.push(translator.t("pricing.readiness.missingNames", { plan: label }));
    }
    if (plan.pricingType === "REQUEST_QUOTE") continue;
    if (!plan.monthlyPrice || !plan.yearlyPrice) {
      issues.push(translator.t("pricing.readiness.missingPrice", { plan: label }));
    }
    if (
      (plan.monthlyPrice || plan.yearlyPrice) &&
      !pricingCurrencyCodeSchema.safeParse(plan.currency).success
    ) {
      issues.push(translator.t("pricing.readiness.currency", { plan: label }));
    }
    if (invalidDiscountPair(plan.monthlyPrice, plan.monthlyPriceBeforeDiscount)) {
      issues.push(translator.t("pricing.readiness.monthlyDiscount", { plan: label }));
    }
    if (invalidDiscountPair(plan.yearlyPrice, plan.yearlyPriceBeforeDiscount)) {
      issues.push(translator.t("pricing.readiness.yearlyDiscount", { plan: label }));
    }
  }
  return issues;
}
