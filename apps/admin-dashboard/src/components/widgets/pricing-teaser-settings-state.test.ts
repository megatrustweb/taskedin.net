import { describe, expect, it } from "vitest";

import type { PricingPlan } from "../../lib/types";
import {
  moveSelectedPricingPlan,
  normalizeSelectedPricingPlanIds,
  toggleSelectedPricingPlan
} from "./pricing-teaser-settings-state";

const plans = [
  { id: "starter-id", key: "starter" },
  { id: "growth-id", key: "growth" },
  { id: "enterprise-id", key: "enterprise" },
  { id: "fourth-id", key: "fourth" }
] as PricingPlan[];

describe("pricing teaser settings state", () => {
  it("normalizes legacy keys to canonical IDs, removes duplicates, and caps selection at three", () => {
    expect(
      normalizeSelectedPricingPlanIds(
        ["growth", "starter-id", "growth-id", "missing", "enterprise", "fourth"],
        plans
      )
    ).toEqual(["growth-id", "starter-id", "enterprise-id"]);
  });

  it("prevents a fourth selection while allowing removal and ordered movement", () => {
    const selected = ["starter-id", "growth-id", "enterprise-id"];

    expect(toggleSelectedPricingPlan(selected, "fourth-id")).toEqual(selected);
    expect(toggleSelectedPricingPlan(selected, "growth-id")).toEqual([
      "starter-id",
      "enterprise-id"
    ]);
    expect(moveSelectedPricingPlan(selected, 2, 0)).toEqual([
      "enterprise-id",
      "starter-id",
      "growth-id"
    ]);
  });
});
