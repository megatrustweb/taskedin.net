-- Keep these draft defaults aligned with prisma/seed/cms/feature-detail-template.ts.
-- No Page or PageWidget is changed. Existing TemplateSection IDs are reused.
CREATE OR REPLACE FUNCTION pg_temp.feature_detail_draft_items(
  prefix TEXT, item_count INTEGER, item_title TEXT, item_kind TEXT, legacy_items JSONB
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
BEGIN
  IF legacy_items IS NOT NULL AND (
    jsonb_typeof(legacy_items) <> 'array'
    OR jsonb_array_length(legacy_items) > item_count
    OR EXISTS (
      SELECT 1 FROM jsonb_array_elements(legacy_items) AS item
      WHERE jsonb_typeof(item) <> 'object' OR item - ARRAY['title', 'description'] <> '{}'::jsonb
    )
  ) THEN
    RAISE EXCEPTION 'Feature Detail template has incompatible legacy % items.', prefix;
  END IF;

  RETURN (
    SELECT jsonb_agg(
      jsonb_build_object('id', prefix || '-' || position) ||
      CASE WHEN item_kind = 'trust' THEN
        jsonb_build_object('iconKey', 'layers', 'label', item_title)
      ELSE
        jsonb_build_object(
          'title', COALESCE(legacy_items -> (position - 1) ->> 'title', item_title),
          'description', COALESCE(legacy_items -> (position - 1) ->> 'description', '')
        ) ||
        CASE item_kind
          WHEN 'icon' THEN jsonb_build_object('iconKey', 'layers')
          WHEN 'media' THEN jsonb_build_object('mediaId', 'draft-select-media-' || position)
          ELSE '{}'::jsonb
        END
      END
      ORDER BY position
    )
    FROM generate_series(1, item_count) AS position
  );
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.feature_detail_draft_content(
  preset TEXT, block_name TEXT, arabic BOOLEAN, legacy JSONB
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  item_title TEXT := CASE WHEN arabic THEN 'أضف المحتوى' ELSE 'Add content' END;
  compatible_fields TEXT[] := ARRAY['eyebrow', 'title', 'description'] ||
    CASE
      WHEN preset IN ('featureDetailHero', 'featureDetailCta') THEN ARRAY['primaryCtaLabel', 'secondaryCtaLabel']
      WHEN preset = 'featureDetailProblem' THEN ARRAY['problem_solved']
      WHEN preset = 'featureDetailProcess' THEN ARRAY['steps']
      WHEN preset = 'featureDetailBenefits' THEN ARRAY['benefits']
      ELSE ARRAY[]::TEXT[]
    END;
  common JSONB := jsonb_build_object(
    'eyebrow', COALESCE(legacy ->> 'eyebrow', CASE WHEN arabic THEN 'مسودة' ELSE 'Draft' END),
    'title', COALESCE(legacy ->> 'title', block_name),
    'description', COALESCE(legacy ->> 'description', '')
  );
BEGIN
  IF legacy IS NOT NULL AND (
    jsonb_typeof(legacy) <> 'object' OR legacy - compatible_fields <> '{}'::jsonb
  ) THEN
    RAISE EXCEPTION 'Feature Detail template has incompatible legacy % content.', preset;
  END IF;

  RETURN common || CASE
    WHEN preset IN ('featureDetailHero', 'featureDetailCta') THEN jsonb_build_object(
      'primaryCtaLabel', COALESCE(legacy ->> 'primaryCtaLabel', ''),
      'secondaryCtaLabel', COALESCE(legacy ->> 'secondaryCtaLabel', ''),
      'trustItems', pg_temp.feature_detail_draft_items('trust', 3, item_title, 'trust', NULL)
    )
    WHEN preset = 'featureDetailProblem' THEN jsonb_build_object(
      'problems', pg_temp.feature_detail_draft_items('problem', 5, item_title, 'icon', legacy -> 'problem_solved')
    )
    WHEN preset = 'featureDetailProcess' THEN jsonb_build_object(
      'steps', pg_temp.feature_detail_draft_items('step', 5, item_title, 'step', legacy -> 'steps')
    )
    WHEN preset = 'featureDetailBenefits' THEN jsonb_build_object(
      'teamTitle', CASE WHEN arabic THEN 'الفرق' ELSE 'Teams' END,
      'teamDescription', '',
      'benefits', pg_temp.feature_detail_draft_items('benefit', 6, item_title, 'icon', legacy -> 'benefits'),
      'teamUseCases', pg_temp.feature_detail_draft_items('team', 6, item_title, 'icon', NULL)
    )
    WHEN preset = 'featureDetailMedia' THEN jsonb_build_object(
      'mediaItems', pg_temp.feature_detail_draft_items('media', 3, item_title, 'media', NULL)
    )
    WHEN preset = 'featureDetailRelated' THEN jsonb_build_object(
      'learnMoreLabel', CASE WHEN arabic THEN 'اعرف المزيد' ELSE 'Learn more' END
    )
  END;
END;
$$;

DO $$
DECLARE
  template_id TEXT;
  matched_sections INTEGER;
  ordering_offset INTEGER;
BEGIN
  SELECT "id" INTO template_id
  FROM "Template"
  WHERE "key" = 'feature_detail_template'
    AND "isSystem" AND "purpose" = 'FEATURE_DETAIL' AND "status" = 'ACTIVE'
  FOR UPDATE;

  -- Prisma may replay the migration before any managed data is seeded.
  IF template_id IS NULL THEN
    RETURN;
  END IF;

  CREATE TEMP TABLE feature_detail_template_plan ON COMMIT DROP AS
  WITH canonical (ordering, renderer, preset) AS (
    VALUES
      (0, 'feature_detail_hero', 'featureDetailHero'),
      (1, 'problem_solved', 'featureDetailProblem'),
      (2, 'how_it_works', 'featureDetailProcess'),
      (3, 'benefits', 'featureDetailBenefits'),
      (4, 'media_gallery', 'featureDetailMedia'),
      (5, 'feature_listing', 'featureDetailRelated'),
      (6, 'cta_banner', 'featureDetailCta')
  ), current_sections AS (
    SELECT section.*, block."key" AS block_key
    FROM "TemplateSection" AS section
    JOIN "BlockDefinition" AS block ON block."id" = section."blockDefinitionId"
    WHERE section."templateId" = template_id
  )
  SELECT
    canonical.ordering, canonical.renderer, canonical.preset,
    definition."id" AS block_id, definition."nameAr" AS name_ar, definition."nameEn" AS name_en,
    section."id" AS section_id, section."ordering" AS prior_ordering, section."status" AS prior_status,
    section."isRequired" AS prior_required, section."config" AS prior_config,
    COALESCE(
      section."config" #>> '{presentation,preset}' = canonical.preset
      AND section."config" #>> '{presentation,widgetKey}' = canonical.renderer,
      FALSE
    ) AS current_preset,
    jsonb_build_object(
      'presentation', jsonb_build_object('widgetKey', canonical.renderer, 'preset', canonical.preset),
      'featureDetail', CASE WHEN canonical.preset = 'featureDetailRelated' THEN
        jsonb_build_object('relatedFeaturePageIds', ARRAY[
          'draft-select-feature-1', 'draft-select-feature-2', 'draft-select-feature-3', 'draft-select-feature-4'
        ])
      ELSE '{}'::jsonb END
    ) AS draft_config,
    CASE WHEN section.block_key LIKE '%.default' AND section."version" > 1 THEN section."contentAr" END AS legacy_ar,
    CASE WHEN section.block_key LIKE '%.default' AND section."version" > 1 THEN section."contentEn" END AS legacy_en,
    COALESCE(section.block_key LIKE '%.default', FALSE) AS legacy
  FROM canonical
  JOIN "BlockDefinition" AS definition
    ON definition."key" = 'feature_detail.' || canonical.renderer || '.' || canonical.preset
    AND definition."styleKey" = canonical.preset
    AND definition."status" = 'ACTIVE'
  JOIN "WidgetDefinition" AS widget
    ON widget."id" = definition."widgetDefinitionId"
    AND widget."key" = canonical.renderer AND widget."status" = 'ACTIVE'
  LEFT JOIN current_sections AS section
    ON section.block_key IN (definition."key", 'feature_detail.' || canonical.renderer || '.default');

  SELECT COUNT(section_id) INTO matched_sections FROM feature_detail_template_plan;
  IF (SELECT COUNT(DISTINCT ordering) FROM feature_detail_template_plan) <> 7 THEN
    RAISE EXCEPTION 'The Feature Detail template requires all seven active canonical Blocks and renderers.';
  END IF;
  IF (SELECT COUNT(*) FROM feature_detail_template_plan) <> 7
    OR matched_sections <> (
      SELECT COUNT(*) FROM "TemplateSection" WHERE "templateId" = template_id
    )
    OR EXISTS (
      SELECT 1 FROM feature_detail_template_plan
      WHERE section_id IS NOT NULL AND NOT legacy AND NOT current_preset
    )
  THEN
    RAISE EXCEPTION 'The Feature Detail template contains sections that cannot be upgraded in place.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM feature_detail_template_plan
    WHERE section_id IS NULL OR legacy OR prior_ordering <> ordering
      OR prior_status <> 'ACTIVE' OR NOT prior_required
  ) THEN
    RETURN;
  END IF;

  -- Move rows out of positions 0–6 before sorting. Preserve IDs and bump
  -- section versions only when their final state changes.
  SELECT COALESCE(MAX(prior_ordering), 0) + 7 INTO ordering_offset
  FROM feature_detail_template_plan;
  UPDATE "TemplateSection"
  SET "ordering" = "ordering" + ordering_offset
  WHERE "templateId" = template_id;

  UPDATE "TemplateSection" AS section
  SET
    "blockDefinitionId" = plan.block_id,
    "contentAr" = CASE WHEN NOT plan.current_preset THEN pg_temp.feature_detail_draft_content(
      plan.preset, plan.name_ar, TRUE, plan.legacy_ar
    ) ELSE section."contentAr" END,
    "contentEn" = CASE WHEN NOT plan.current_preset THEN pg_temp.feature_detail_draft_content(
      plan.preset, plan.name_en, FALSE, plan.legacy_en
    ) ELSE section."contentEn" END,
    "config" = CASE WHEN NOT plan.current_preset THEN
      (CASE WHEN plan.legacy_ar IS NOT NULL OR plan.legacy_en IS NOT NULL
        THEN COALESCE(plan.prior_config, '{}'::jsonb) - 'localPlaceholder'
        ELSE '{}'::jsonb END)
      || plan.draft_config
    ELSE section."config" END,
    "ordering" = plan.ordering,
    "status" = 'ACTIVE',
    "isRequired" = TRUE,
    "version" = section."version" + CASE
      WHEN plan.legacy OR plan.prior_ordering <> plan.ordering
        OR plan.prior_status <> 'ACTIVE' OR NOT plan.prior_required THEN 1 ELSE 0
    END,
    "updatedAt" = CASE
      WHEN plan.legacy OR plan.prior_ordering <> plan.ordering
        OR plan.prior_status <> 'ACTIVE' OR NOT plan.prior_required THEN CURRENT_TIMESTAMP
      ELSE section."updatedAt"
    END
  FROM feature_detail_template_plan AS plan
  WHERE section."id" = plan.section_id;

  INSERT INTO "TemplateSection" (
    "id", "templateId", "blockDefinitionId", "contentAr", "contentEn", "config",
    "ordering", "status", "isRequired", "updatedAt"
  )
  SELECT
    gen_random_uuid(), template_id, block_id,
    pg_temp.feature_detail_draft_content(preset, name_ar, TRUE, NULL),
    pg_temp.feature_detail_draft_content(preset, name_en, FALSE, NULL),
    draft_config,
    ordering, 'ACTIVE', TRUE, CURRENT_TIMESTAMP
  FROM feature_detail_template_plan
  WHERE section_id IS NULL;

  UPDATE "Template"
  SET "version" = "version" + 1, "revision" = "revision" + 1, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "id" = template_id;
END;
$$;
