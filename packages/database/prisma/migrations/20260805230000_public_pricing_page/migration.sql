-- Give every pricing plan a stable CMS/API identity without destroying existing rows.
ALTER TABLE "PricingPlan" ADD COLUMN "key" TEXT;

UPDATE "PricingPlan"
SET "key" = CASE
  WHEN "featuresJson" ->> 'planKey' ~ '^[a-z0-9][a-z0-9_-]+$'
    THEN "featuresJson" ->> 'planKey'
  ELSE 'pricing-plan-' || SUBSTRING(REPLACE("id", '-', '') FROM 1 FOR 12)
END;

-- Preserve legacy feature text while moving it into the allowlisted v1 shape.
UPDATE "PricingPlan"
SET "featuresJson" = jsonb_build_object(
  'version', 1,
  'features', COALESCE(
    (
      SELECT jsonb_agg(jsonb_build_object('ar', '', 'en', feature_value))
      FROM jsonb_array_elements_text(
        CASE
          WHEN jsonb_typeof("featuresJson" -> 'features') = 'array'
            THEN "featuresJson" -> 'features'
          ELSE '[]'::jsonb
        END
      ) AS feature_value
    ),
    '[]'::jsonb
  ),
  'limits', '[]'::jsonb
)
WHERE "featuresJson" IS NULL OR "featuresJson" ->> 'version' IS DISTINCT FROM '1';

-- The legacy local seed used TBD as a currency and zero as a missing price.
UPDATE "PricingPlan"
SET
  "monthlyPrice" = NULL,
  "yearlyPrice" = NULL,
  "monthlyPriceBeforeDiscount" = NULL,
  "yearlyPriceBeforeDiscount" = NULL,
  "currency" = NULL
WHERE "currency" IS NOT NULL AND ("currency" !~ '^[A-Z]{3}$' OR "currency" = 'TBD');

-- Convert untyped comparison values into the v1 discriminated cell contract.
UPDATE "PricingComparisonRow"
SET "values" = jsonb_build_object(
  'version', 1,
  'group', jsonb_build_object(
    'key', 'legacy-group',
    'labelAr', COALESCE(NULLIF("values" ->> 'group', ''), 'عام'),
    'labelEn', COALESCE(NULLIF("values" ->> 'group', ''), 'General'),
    'ordering', 0
  ),
  'tooltipAr', COALESCE("values" ->> 'tooltipAr', ''),
  'tooltipEn', COALESCE("values" ->> 'tooltipEn', ''),
  'cells', COALESCE(
    (
      SELECT jsonb_object_agg(
        cell.key,
        CASE
          WHEN cell.value IN ('"TBD"'::jsonb, 'null'::jsonb) THEN '{"kind":"missing"}'::jsonb
          WHEN cell.value = 'true'::jsonb THEN '{"kind":"included"}'::jsonb
          WHEN cell.value = 'false'::jsonb THEN '{"kind":"unavailable"}'::jsonb
          WHEN jsonb_typeof(cell.value) = 'number'
            THEN jsonb_build_object('kind', 'number', 'value', cell.value)
          WHEN jsonb_typeof(cell.value) = 'string'
            THEN jsonb_build_object('kind', 'text', 'ar', '', 'en', cell.value #>> '{}')
          ELSE '{"kind":"missing"}'::jsonb
        END
      )
      FROM jsonb_each(
        CASE
          WHEN jsonb_typeof("values" -> 'values') = 'object'
            THEN "values" -> 'values'
          ELSE '{}'::jsonb
        END
      ) AS cell
    ),
    '{}'::jsonb
  )
)
WHERE "values" ->> 'version' IS DISTINCT FROM '1';

WITH ranked_keys AS (
  SELECT "id", "key", ROW_NUMBER() OVER (PARTITION BY "key" ORDER BY "createdAt", "id") AS key_rank
  FROM "PricingPlan"
)
UPDATE "PricingPlan" AS plan
SET "key" = ranked_keys."key" || '-' || SUBSTRING(REPLACE(plan."id", '-', '') FROM 1 FOR 8)
FROM ranked_keys
WHERE plan."id" = ranked_keys."id" AND ranked_keys.key_rank > 1;

ALTER TABLE "PricingPlan" ALTER COLUMN "key" SET NOT NULL;
CREATE UNIQUE INDEX "PricingPlan_key_key" ON "PricingPlan"("key");
