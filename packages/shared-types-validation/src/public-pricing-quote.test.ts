import { describe, expect, it } from "vitest";

import { publicPricingQuoteSchema } from "./phase-4b.ts";
import { parsePublicPricingQuote } from "./public-form-runtime.ts";

const valid = {
  fullName: "Example User",
  companyName: "Example Team",
  email: "sales@example.test",
  country: "EG",
  phone: "+20 (10) 1234-5678",
  pricingPlanId: "plan-basic",
  idempotencyKey: "42dde36f-bd86-4841-a731-188464e766fc",
  teamSize: 25
};

describe("public pricing quote submission", () => {
  it.each([
    valid,
    { ...valid, message: "Line 1\nLine 2", pricingModuleIds: ["module-1", "module-2"] },
    { ...valid, teamSize: 1, companyName: "شركة", pricingModuleIds: [] }
  ])("accepts a complete form without any client-supplied routing", (input) => {
    expect(publicPricingQuoteSchema.parse(input)).toEqual(input);
    expect(parsePublicPricingQuote(input)).toEqual({ success: true, data: input });
  });

  it.each([
    { pricingPlanId: " " },
    { companyName: " " },
    { phone: "12-34-56" },
    { phone: "1111111111111111111" },
    { phone: "111+123456" },
    { email: "invalid" },
    { country: "Egypt" },
    { idempotencyKey: "42dde36f-bd86-1841-a731-188464e766fc" },
    { requestTypeId: valid.idempotencyKey },
    { teamSize: 1.2 },
    { teamSize: 0 },
    { teamSize: 10_000_001 },
    { message: "m".repeat(4001) },
    { pricingModuleIds: ["x", "x"] },
    { pricingModuleIds: [""] },
    { pricingModuleIds: Array.from({ length: 101 }, (_, i) => String(i)) }
  ])("rejects invalid or forged data in both parsers", (changes) => {
    const input = { ...valid, ...changes };
    expect(publicPricingQuoteSchema.safeParse(input).success).toBe(false);
    expect(parsePublicPricingQuote(input).success).toBe(false);
  });
});
