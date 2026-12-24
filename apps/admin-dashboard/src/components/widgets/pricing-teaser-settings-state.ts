import { MAX_PUBLISHED_PRICING_PLANS } from "@taskedin/shared-types-validation";
import type { PricingPlan } from "../../lib/types";

export function normalizeSelectedPricingPlanIds(
  values: readonly unknown[],
  plans: readonly Pick<PricingPlan, "id" | "key">[]
) {
  const selected: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const candidate = value.trim();
    const plan =
      plans.find(({ id }) => id === candidate) ?? plans.find(({ key }) => key === candidate);
    if (!plan || selected.includes(plan.id)) continue;
    selected.push(plan.id);
    if (selected.length === MAX_PUBLISHED_PRICING_PLANS) break;
  }
  return selected;
}

export function toggleSelectedPricingPlan(selected: readonly string[], planId: string) {
  if (selected.includes(planId)) return selected.filter((id) => id !== planId);
  if (selected.length >= MAX_PUBLISHED_PRICING_PLANS) return [...selected];
  return [...selected, planId];
}

export function moveSelectedPricingPlan(
  selected: readonly string[],
  fromIndex: number,
  toIndex: number
) {
  if (
    fromIndex < 0 ||
    fromIndex >= selected.length ||
    toIndex < 0 ||
    toIndex >= selected.length ||
    fromIndex === toIndex
  )
    return [...selected];
  const next = [...selected];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
}
