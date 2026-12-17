"use client";

import { PricingList } from "../../features/pricing/pricing-list";
export {
  blankPricingPlanForm,
  pricingPlanPayload,
  pricingPlanValidationKey
} from "./pricing-plan-form";

export function PricingPlansManager() {
  return <PricingList kind="plans" />;
}
