-- Canonicalize the active Home Features Wheel as V2 without replacing the
-- BlockDefinition row or any Template/Page composition relationship.

DO $$
DECLARE
  source_count INTEGER;
  target_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO source_count
  FROM "BlockDefinition"
  WHERE "key" = 'home.cards_grid.featuresWheelV3';

  SELECT COUNT(*) INTO target_count
  FROM "BlockDefinition"
  WHERE "key" = 'home.cards_grid.featuresWheelV2';

  -- Prisma replays migrations against a pristine shadow database before seed
  -- data exists. In that valid state there is nothing to rename; every update
  -- below is intentionally a no-op.
  IF source_count = 0 AND target_count = 0 THEN
    RETURN;
  END IF;

  IF source_count <> 1 THEN
    RAISE EXCEPTION 'Features Wheel V3 source count must be exactly one; found %.', source_count;
  END IF;

  IF target_count <> 0 THEN
    RAISE EXCEPTION 'Features Wheel V2 target key already exists.';
  END IF;
END
$$;

CREATE FUNCTION pg_temp.rename_features_wheel_v2_copy(
  input JSONB,
  from_eyebrow TEXT,
  to_eyebrow TEXT,
  from_explorer TEXT,
  to_explorer TEXT
)
RETURNS JSONB
LANGUAGE SQL
IMMUTABLE
STRICT
AS $$
  WITH eyebrow_replaced AS (
    SELECT CASE
      WHEN input ->> 'eyebrow' = from_eyebrow
        THEN jsonb_set(input, '{eyebrow}', to_jsonb(to_eyebrow), false)
      ELSE input
    END AS value
  )
  SELECT CASE
    WHEN value ->> 'immersivePresentationLabel' = from_explorer
      THEN jsonb_set(value, '{immersivePresentationLabel}', to_jsonb(to_explorer), false)
    ELSE value
  END
  FROM eyebrow_replaced;
$$;

UPDATE "BlockDefinition"
SET "defaultConfig" = jsonb_set(
  "defaultConfig",
  '{presentation,preset}',
  '"featuresWheelV2"'::jsonb,
  false
)
WHERE "key" = 'home.cards_grid.featuresWheelV3'
  AND "defaultConfig" #>> '{presentation,preset}' = 'featuresWheelV3';

UPDATE "TemplateSection"
SET "config" = jsonb_set(
  "config",
  '{presentation,preset}',
  '"featuresWheelV2"'::jsonb,
  false
)
WHERE "blockDefinitionId" = (
  SELECT "id" FROM "BlockDefinition" WHERE "key" = 'home.cards_grid.featuresWheelV3'
)
  AND "config" #>> '{presentation,preset}' = 'featuresWheelV3';

UPDATE "PageWidget"
SET "config" = jsonb_set(
  "config",
  '{presentation,preset}',
  '"featuresWheelV2"'::jsonb,
  false
)
WHERE "blockDefinitionId" = (
  SELECT "id" FROM "BlockDefinition" WHERE "key" = 'home.cards_grid.featuresWheelV3'
)
  AND "config" #>> '{presentation,preset}' = 'featuresWheelV3';

UPDATE "BlockDefinition"
SET
  "defaultContentEn" = pg_temp.rename_features_wheel_v2_copy(
    "defaultContentEn",
    'OUR FEATURES V3',
    'OUR FEATURES V2',
    'Taskedin Features V3 explorer',
    'Taskedin Features V2 explorer'
  ),
  "defaultContentAr" = pg_temp.rename_features_wheel_v2_copy(
    "defaultContentAr",
    'مميزاتنا — الإصدار الثالث',
    'مميزاتنا — الإصدار الثاني',
    'مستكشف مميزات Taskedin — الإصدار الثالث',
    'مستكشف مميزات Taskedin — الإصدار الثاني'
  )
WHERE "key" = 'home.cards_grid.featuresWheelV3';

UPDATE "TemplateSection"
SET
  "contentEn" = pg_temp.rename_features_wheel_v2_copy(
    "contentEn",
    'OUR FEATURES V3',
    'OUR FEATURES V2',
    'Taskedin Features V3 explorer',
    'Taskedin Features V2 explorer'
  ),
  "contentAr" = pg_temp.rename_features_wheel_v2_copy(
    "contentAr",
    'مميزاتنا — الإصدار الثالث',
    'مميزاتنا — الإصدار الثاني',
    'مستكشف مميزات Taskedin — الإصدار الثالث',
    'مستكشف مميزات Taskedin — الإصدار الثاني'
  )
WHERE "blockDefinitionId" = (
  SELECT "id" FROM "BlockDefinition" WHERE "key" = 'home.cards_grid.featuresWheelV3'
);

UPDATE "PageWidget"
SET
  "contentEn" = pg_temp.rename_features_wheel_v2_copy(
    "contentEn",
    'OUR FEATURES V3',
    'OUR FEATURES V2',
    'Taskedin Features V3 explorer',
    'Taskedin Features V2 explorer'
  ),
  "contentAr" = pg_temp.rename_features_wheel_v2_copy(
    "contentAr",
    'مميزاتنا — الإصدار الثالث',
    'مميزاتنا — الإصدار الثاني',
    'مستكشف مميزات Taskedin — الإصدار الثالث',
    'مستكشف مميزات Taskedin — الإصدار الثاني'
  )
WHERE "blockDefinitionId" = (
  SELECT "id" FROM "BlockDefinition" WHERE "key" = 'home.cards_grid.featuresWheelV3'
);

UPDATE "BlockDefinition"
SET
  "key" = 'home.cards_grid.featuresWheelV2',
  "styleKey" = 'featuresWheelV2',
  "nameEn" = 'Features V2',
  "nameAr" = 'المميزات V2',
  "catalogRevision" = 2,
  "schemaVersion" = 2,
  "version" = "version" + 1,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'home.cards_grid.featuresWheelV3';
