-- Change the renderer in place. Page and Template snapshots remain independent.
DO $merge$
DECLARE
  old_block "BlockDefinition"%ROWTYPE;
  checklist "BlockDefinition"%ROWTYPE;
  s record;
  localized jsonb;
  settings jsonb;
  page_sections text[] := '{}';
  template_sections text[] := '{}';
BEGIN
  LOCK TABLE "BlockDefinition", "Page", "Template", "TemplateSection", "PageWidget"
    IN SHARE ROW EXCLUSIVE MODE;
  SELECT * INTO old_block FROM "BlockDefinition" WHERE key = 'about.media_gallery.aboutProductSpotlight';
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO STRICT checklist FROM "BlockDefinition" WHERE key = 'home.benefits.mediaSplit';

  FOR s IN
    SELECT id, "contentAr", "contentEn", config, true AS is_page
      FROM "PageWidget" WHERE "blockDefinitionId" = old_block.id
    UNION ALL
    SELECT id, "contentAr", "contentEn", config, false
      FROM "TemplateSection" WHERE "blockDefinitionId" = old_block.id
  LOOP
    SELECT jsonb_object_agg(lang,
      (body - 'bullets' - 'callouts') || jsonb_build_object('benefits', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object('id', 'callout-' || pos,
            'title', coalesce(item->>'label', item->>'title', item->>'text', item #>> '{}'))
          || CASE WHEN jsonb_typeof(item) = 'object' THEN item - 'label' ELSE '{}'::jsonb END
          ORDER BY pos)
        FROM jsonb_array_elements(coalesce(body->'bullets', body->'callouts', body->'benefits', '[]'))
          WITH ORDINALITY AS points(item, pos)
      ), '[]'::jsonb)))
    INTO localized FROM (VALUES ('ar', s."contentAr"), ('en', s."contentEn")) AS copy(lang, body);

    settings := (coalesce(s.config, '{}') - 'mediaIdAr' - 'mediaIdEn') ||
      jsonb_build_object('presentation', coalesce(s.config->'presentation', '{"version":1}') ||
        '{"widgetKey":"benefits","preset":"mediaSplit"}'::jsonb);
    IF coalesce(nullif(s.config->>'mediaIdAr',''), nullif(s.config->>'mediaIdEn','')) IS NOT NULL THEN
      settings := settings || jsonb_build_object('localizedImages',
        coalesce(settings->'localizedImages', '[]') || jsonb_build_array(jsonb_strip_nulls(
          jsonb_build_object('path', jsonb_build_array('mediaId'),
            'mediaIdAr', nullif(s.config->>'mediaIdAr',''), 'mediaIdEn', nullif(s.config->>'mediaIdEn','')))));
    END IF;
    IF s.is_page THEN
      UPDATE "PageWidget" SET "blockDefinitionId" = checklist.id,
        "widgetDefinitionId" = checklist."widgetDefinitionId",
        "contentAr" = localized->'ar', "contentEn" = localized->'en', config = settings,
        version = version + 1, "updatedAt" = now() WHERE id = s.id;
      page_sections := array_append(page_sections, s.id);
    ELSE
      UPDATE "TemplateSection" SET "blockDefinitionId" = checklist.id,
        "contentAr" = localized->'ar', "contentEn" = localized->'en', config = settings,
        version = version + 1, "updatedAt" = now() WHERE id = s.id;
      template_sections := array_append(template_sections, s.id);
    END IF;
  END LOOP;

  UPDATE "Page" SET version = version + 1, "updatedAt" = now()
    WHERE id IN (SELECT "pageId" FROM "PageWidget" WHERE id = ANY(page_sections));
  UPDATE "Template" SET version = version + 1, revision = revision + 1, "updatedAt" = now()
    WHERE id IN (SELECT "templateId" FROM "TemplateSection" WHERE id = ANY(template_sections));

  -- Keep the retired defaults for recovery without overwriting the shared block.
  INSERT INTO "AuditLog" (id, action, "entityType", "entityId", metadata)
    VALUES (gen_random_uuid()::text, 'block.merge', 'BlockDefinition', old_block.id,
      jsonb_build_object('from', old_block.key, 'to', checklist.key,
        'pageSections', page_sections, 'templateSections', template_sections,
        'contentAr', old_block."defaultContentAr", 'contentEn', old_block."defaultContentEn",
        'config', old_block."defaultConfig"));
  DELETE FROM "BlockDefinition" WHERE id = old_block.id;
END
$merge$;
