-- The legacy local seed used TBD/0 to mean "not provided". Keep missing data explicit.
UPDATE "PricingPlan"
SET
  "monthlyPrice" = NULL,
  "yearlyPrice" = NULL,
  "monthlyPriceBeforeDiscount" = NULL,
  "yearlyPriceBeforeDiscount" = NULL,
  "currency" = NULL
WHERE "currency" = 'TBD';
