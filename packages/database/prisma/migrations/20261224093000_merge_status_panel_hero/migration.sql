-- Merge the obsolete identity in one transaction. Preserve order, lineage and publishing state.
DO $merge$
DECLARE
  retired "BlockDefinition"%ROWTYPE;
  target "BlockDefinition"%ROWTYPE;
  section record;
  draft "EditorialDraft"%ROWTYPE;
  entry jsonb;
  revised jsonb;
  body jsonb;
  cfg jsonb;
  lang text;
  accent_set jsonb := '[{"id":"search","iconKey":"search"},{"id":"support","iconKey":"headset"},{"id":"answers","iconKey":"help"}]';
  page_versions jsonb := '{}';
  template_versions jsonb := '{}';
  source_revisions jsonb := '{}';
  changed_drafts text[] := '{}';
  page_rows text[] := '{}';
  template_rows text[] := '{}';
  page_row_versions jsonb := '{}';
  template_row_versions jsonb := '{}';
  delta jsonb;
  original jsonb;
  fields text[] := ARRAY['visualTitle','visualStatus','visualRowOne','visualRowTwo','visualRowThree'];
BEGIN
  SET LOCAL lock_timeout = '5s';
  LOCK TABLE "BlockDefinition", "Page", "Template", "TemplateSection", "PageWidget", "EditorialDraft"
    IN SHARE ROW EXCLUSIVE MODE;
  SELECT * INTO retired FROM "BlockDefinition" WHERE key = 'faq.inner_hero.faqsHero';
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO STRICT target FROM "BlockDefinition" WHERE key = 'contact.inner_hero.contactHero';
  IF target."widgetDefinitionId" <> retired."widgetDefinitionId" OR target.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'The active Form Link Hero must use the same inner hero renderer';
  END IF;

  -- Apply the same mapping to saved snapshots and new or edited rows inside unpublished drafts.
  FOR section IN
    SELECT 'page' AS kind, w.id, w.version, w."contentAr", w."contentEn", w.config,
      NULL::text AS draft_id, NULL::integer AS pos
    FROM "PageWidget" w WHERE w."blockDefinitionId" = retired.id
    UNION ALL
    SELECT 'template', t.id, t.version, t."contentAr", t."contentEn", t.config, NULL, NULL
    FROM "TemplateSection" t WHERE t."blockDefinitionId" = retired.id
    UNION ALL
    SELECT 'draft', row_data->>'id', d.version, row_data#>'{value,contentAr}',
      row_data#>'{value,contentEn}', row_data#>'{value,config}', d.id, ord::integer - 1
    FROM "EditorialDraft" d, jsonb_array_elements(d.payload->'sections') WITH ORDINALITY AS entries(row_data, ord)
    WHERE row_data#>>'{value,blockDefinitionId}' = retired.id
  LOOP
    cfg := coalesce(nullif(section.config, 'null'), '{}');
    cfg := (cfg - 'localPlaceholder') || jsonb_build_object('presentation',
      coalesce(nullif(cfg->'presentation','null'), '{"version":1}') ||
      '{"widgetKey":"inner_hero","preset":"contactHero"}'::jsonb);
    -- Only use the replacement's image, never its contact form link or Contact page copy.
    IF coalesce(nullif(cfg->>'mediaId',''), nullif(cfg->>'backgroundMediaId','')) IS NULL
       AND nullif(target."defaultConfig"->>'mediaId','') IS NOT NULL THEN
      cfg := cfg || jsonb_build_object('mediaId',target."defaultConfig"->>'mediaId');
    END IF;
    revised := jsonb_build_object('config',cfg,'blockDefinitionId',target.id);
    original := jsonb_build_object('contentAr',section."contentAr",'contentEn',section."contentEn",
      'config',section.config,'blockDefinitionId',retired.id);
    FOREACH lang IN ARRAY ARRAY['contentAr','contentEn'] LOOP
      body := (original->lang) - fields;
      IF lang = 'contentAr' AND body->>'description' =
        'تعرّف على طريقة إسناد المهام ومتابعة قرارات الاجتماعات ومعرفة ما أنجزه فريقك.' THEN
        body := body || jsonb_build_object('description','ابحث في الأسئلة الشائعة عن المهام والاجتماعات والتقارير، أو تواصل مع فريق الدعم إذا احتجت إلى مساعدة إضافية.');
      ELSIF lang = 'contentEn' AND body->>'description' =
        'Learn how to assign tasks, follow up after meetings and see what your team has finished.' THEN
        body := body || jsonb_build_object('description','Search the FAQs for help with tasks, meetings and reports. If you still have a question, contact our support team.');
      END IF;
      IF NOT body ? 'accents' THEN body := body || jsonb_build_object('accents',accent_set); END IF;
      IF NOT body ? 'mediaAlt' AND cfg->>'mediaId' = target."defaultConfig"->>'mediaId' THEN
        body := body || jsonb_strip_nulls(jsonb_build_object('mediaAlt', CASE WHEN lang='contentAr'
          THEN target."defaultContentAr"->'mediaAlt' ELSE target."defaultContentEn"->'mediaAlt' END));
      END IF;
      revised := revised || jsonb_build_object(lang,body);
    END LOOP;
    -- Keep only changed keys, not unrelated URLs, draft text or the complete draft.
    delta := '{}';
    FOREACH lang IN ARRAY ARRAY['contentAr','contentEn','config'] LOOP
      body := coalesce(nullif(original->lang,'null'),'{}');
      delta := delta || jsonb_build_object(lang, jsonb_build_object(
        'before', (SELECT coalesce(jsonb_object_agg(key,value),'{}') FROM jsonb_each(body)
          WHERE value IS DISTINCT FROM revised->lang->key),
        'added', (SELECT coalesce(jsonb_agg(key),'[]') FROM jsonb_object_keys(revised->lang) AS keys(key)
          WHERE NOT body ? key)));
    END LOOP;
    INSERT INTO "AuditLog" (id, action, "entityType", "entityId", metadata) VALUES
      (gen_random_uuid()::text,'block.merge_section',CASE section.kind WHEN 'page' THEN 'PageWidget'
        WHEN 'template' THEN 'TemplateSection' ELSE 'EditorialDraft' END,coalesce(section.draft_id,section.id),
        jsonb_build_object('from',retired.id,'to',target.id,'rowId',section.id,'version',section.version,
          'delta',delta,'nullConfig',section.config IS NULL OR section.config = 'null'::jsonb));
    IF section.kind = 'page' THEN
      UPDATE "PageWidget" SET "blockDefinitionId" = target.id,
        "contentAr" = revised->'contentAr', "contentEn" = revised->'contentEn', config = cfg,
        version = version + 1, "updatedAt" = now() WHERE id = section.id;
      page_rows := array_append(page_rows, section.id);
      page_row_versions := page_row_versions || jsonb_build_object(section.id,section.version);
    ELSIF section.kind = 'template' THEN
      UPDATE "TemplateSection" SET "blockDefinitionId" = target.id,
        "contentAr" = revised->'contentAr', "contentEn" = revised->'contentEn', config = cfg,
        version = version + 1, "updatedAt" = now() WHERE id = section.id;
      template_rows := array_append(template_rows, section.id);
      template_row_versions := template_row_versions || jsonb_build_object(section.id,section.version);
    ELSE
      UPDATE "EditorialDraft" SET payload = jsonb_set(payload,ARRAY['sections',section.pos::text,'value'],
        (payload->'sections'->section.pos->'value') || revised) WHERE id = section.draft_id;
      changed_drafts := array_append(changed_drafts,section.draft_id);
    END IF;
  END LOOP;

  SELECT coalesce(jsonb_object_agg(id,version),'{}') INTO page_versions FROM "Page"
    WHERE id IN (SELECT "pageId" FROM "PageWidget" WHERE id = ANY(page_rows));
  SELECT coalesce(jsonb_object_agg(id,version),'{}'), coalesce(jsonb_object_agg(id,revision),'{}')
    INTO template_versions, source_revisions FROM "Template"
    WHERE id IN (SELECT "templateId" FROM "TemplateSection" WHERE id = ANY(template_rows));

  -- Rebase only exact current versions. Stale edits must still conflict at publish time.
  FOR draft IN SELECT * FROM "EditorialDraft" LOOP
    revised := draft.payload;
    IF page_versions->draft."pageId" = to_jsonb(draft."ownerVersion")
       OR template_versions->draft."templateId" = to_jsonb(draft."ownerVersion") THEN
      revised := revised || jsonb_build_object('ownerVersion',draft."ownerVersion" + 1);
    END IF;
    IF jsonb_typeof(draft.payload->'sections') = 'array' THEN
      FOR section IN SELECT value, ord::integer - 1 AS pos
        FROM jsonb_array_elements(draft.payload->'sections') WITH ORDINALITY AS items(value,ord)
      LOOP
        entry := section.value;
        IF (CASE WHEN draft."pageId" IS NULL THEN template_row_versions ELSE page_row_versions END)
            ->(entry->>'id') = entry->'version' THEN
          entry := entry || jsonb_build_object('version',(entry->>'version')::int + 1);
        END IF;
        IF source_revisions->(entry#>>'{source,id}') = entry#>'{source,revision}' THEN
          entry := jsonb_set(entry,'{source,revision}',to_jsonb((entry#>>'{source,revision}')::int + 1));
        END IF;
        IF entry IS DISTINCT FROM section.value THEN
          revised := jsonb_set(revised,ARRAY['sections',section.pos::text],entry);
        END IF;
      END LOOP;
    END IF;
    IF draft.id = ANY(changed_drafts) OR revised IS DISTINCT FROM draft.payload THEN
      UPDATE "EditorialDraft" SET payload = revised, "ownerVersion" = (revised->>'ownerVersion')::int,
        version = version + 1, "updatedAt" = now() WHERE id = draft.id;
    END IF;
  END LOOP;
  UPDATE "Page" SET version = version + 1, "updatedAt" = now() WHERE page_versions ? id;
  UPDATE "Template" SET version = version + 1, revision = revision + 1, "updatedAt" = now()
    WHERE template_versions ? id;
  INSERT INTO "AuditLog" (id, action, "entityType", "entityId", metadata)
    VALUES (gen_random_uuid()::text,'block.merge','BlockDefinition',retired.id,
      jsonb_build_object('from',retired.key,'to',target.key,'block',to_jsonb(retired),'pageRows',page_rows,'templateRows',template_rows,
        'pageVersions',page_versions,'templateVersions',template_versions,'templateRevisions',source_revisions));
  DELETE FROM "BlockDefinition" WHERE id = retired.id;
END
$merge$;
