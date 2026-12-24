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
  { id: "fourth-id", key: "fourth" },
  { id: "fifth-id", key: "fifth" },
  { id: "sixth-id", key: "sixth" }
] as PricingPlan[];

describe("pricing teaser settings state", () => {
  it("normalizes legacy keys to canonical IDs, removes duplicates, and caps selection at five", () => {
    expect(
      normalizeSelectedPricingPlanIds(
        ["growth", "starter-id", "growth-id", "missing", "enterprise", "fourth", "fifth", "sixth"],
        plans
      )
    ).toEqual(["growth-id", "starter-id", "enterprise-id", "fourth-id", "fifth-id"]);
  });

  it("allows five selections, removal and ordered movement while preventing a sixth", () => {
    const selected = ["starter-id", "growth-id", "enterprise-id", "fourth-id", "fifth-id"];

    expect(toggleSelectedPricingPlan(selected.slice(0, 4), "fifth-id")).toEqual(selected);
    expect(toggleSelectedPricingPlan(selected, "sixth-id")).toEqual(selected);
    expect(toggleSelectedPricingPlan(selected, "growth-id")).toEqual([
      "starter-id",
      "enterprise-id",
      "fourth-id",
      "fifth-id"
    ]);
    expect(moveSelectedPricingPlan(selected, 4, 0)).toEqual([
      "fifth-id",
      "starter-id",
      "growth-id",
      "enterprise-id",
      "fourth-id"
    ]);
  });
});
