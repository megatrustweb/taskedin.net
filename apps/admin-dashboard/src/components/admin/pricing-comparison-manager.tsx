"use client";

import { PricingList } from "../../features/pricing/pricing-list";
export {
  blankComparisonCell,
  comparisonCellPayload,
  comparisonCellSummary,
  comparisonValidationKey
} from "./pricing-comparison-form";

export function PricingComparisonManager() {
  return <PricingList kind="comparison" />;
}
