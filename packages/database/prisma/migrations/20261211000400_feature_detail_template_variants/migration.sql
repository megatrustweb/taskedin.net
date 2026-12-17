DO $$
DECLARE
  source_id TEXT;
  target_id TEXT;
  variant RECORD;
  copied_count INTEGER;
BEGIN
  SELECT "id" INTO source_id
  FROM "Template"
  WHERE "key" = 'feature_detail_template' AND "purpose" = 'FEATURE_DETAIL' AND "isSystem";

  -- Fresh databases receive the same three presets from the seed catalogue.
  IF source_id IS NULL THEN
    RETURN;
  END IF;

  FOR variant IN
    SELECT * FROM (VALUES
      ('v2', 'feature_detail_template_v2', 'V2 · دليل استخدام الميزة', 'V2 · Feature guide'),
      ('v3', 'feature_detail_template_v3', 'V3 · جولة المنتج أولًا', 'V3 · Product tour first')
    ) AS versions(layout, template_key, name_ar, name_en)
  LOOP
    INSERT INTO "Template" ("id", "key", "nameAr", "nameEn", "purpose", "isSystem", "updatedAt")
    VALUES (gen_random_uuid()::text, variant.template_key, variant.name_ar, variant.name_en,
      'FEATURE_DETAIL', true, CURRENT_TIMESTAMP)
    ON CONFLICT ("key") DO NOTHING
    RETURNING "id" INTO target_id;

    IF target_id IS NULL THEN
      CONTINUE;
    END IF;

    INSERT INTO "TemplateSection" (
      "id", "templateId", "blockDefinitionId", "contentAr", "contentEn", "config",
      "ordering", "status", "isRequired", "updatedAt"
    )
    SELECT gen_random_uuid()::text, target_id, section."blockDefinitionId",
      section."contentAr", section."contentEn",
      jsonb_set(section."config", '{featureDetailLayout}', to_jsonb(variant.layout)),
      CASE WHEN variant.layout = 'v3' THEN ordering.tour_order ELSE ordering.standard_order END,
      'ACTIVE', true, CURRENT_TIMESTAMP
    FROM (VALUES
      ('featureDetailHero', 0, 0),
      ('featureDetailProblem', 1, 2),
      ('featureDetailProcess', 2, 3),
      ('featureDetailBenefits', 3, 4),
      ('featureDetailMedia', 4, 1),
      ('featureDetailRelated', 5, 5),
      ('featureDetailCta', 6, 6)
    ) AS ordering(preset, standard_order, tour_order)
    JOIN LATERAL (
      SELECT "blockDefinitionId", "contentAr", "contentEn", "config"
      FROM "TemplateSection"
      WHERE "templateId" = source_id AND "config" #>> '{presentation,preset}' = ordering.preset
      ORDER BY "isRequired" DESC, "ordering"
      LIMIT 1
    ) AS section ON TRUE;

    GET DIAGNOSTICS copied_count = ROW_COUNT;
    IF copied_count <> 7 THEN
      RAISE EXCEPTION 'Feature Detail template variants require the seven managed source sections.';
    END IF;
  END LOOP;

  UPDATE "TemplateSection"
  SET "config" = jsonb_set("config", '{featureDetailLayout}', '"v1"'),
    "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "templateId" = source_id
    AND "config" #>> '{presentation,preset}' IN (
      'featureDetailHero', 'featureDetailProblem', 'featureDetailProcess', 'featureDetailBenefits',
      'featureDetailMedia', 'featureDetailRelated', 'featureDetailCta'
    )
    AND NOT ("config" ? 'featureDetailLayout');

  GET DIAGNOSTICS copied_count = ROW_COUNT;

  UPDATE "Template"
  SET "nameAr" = 'V1 · صفحة المنتج المتوازنة', "nameEn" = 'V1 · Balanced product page',
    "revision" = "revision" + 1, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "id" = source_id
    AND (copied_count > 0 OR "nameAr" <> 'V1 · صفحة المنتج المتوازنة'
      OR "nameEn" <> 'V1 · Balanced product page');
END
$$;
