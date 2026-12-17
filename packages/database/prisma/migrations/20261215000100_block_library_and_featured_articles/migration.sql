-- The library copies defaults once. Keep each existing translation, page, and
-- template independent, including hidden sections and customized copies.
BEGIN;
SET LOCAL lock_timeout = '8s';
LOCK TABLE "Page", "Template", "BlockDefinition", "TemplateSection", "PageWidget"
  IN SHARE ROW EXCLUSIVE MODE;

CREATE FUNCTION pg_temp.featured_copy(body jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'featuredLabel', body->'featuredLabel', 'readMoreLabel', body->'readMoreLabel'
  ))
$$;

CREATE FUNCTION pg_temp.featured_settings(settings jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_build_object(
    'presentation', coalesce(settings->'presentation', '{}'::jsonb)
      || '{"widgetKey":"blog_listing","preset":"blogsFeatured"}'::jsonb,
    'featuredLimit', coalesce(settings->'featuredLimit', '3'::jsonb)
  )
$$;

-- Create the identity from the old grid, only on initialized installations.
-- Empty databases receive both definitions from the catalogue on first seed.
INSERT INTO "BlockDefinition" (
  id, key, "nameAr", "nameEn", category, "styleKey", "widgetDefinitionId",
  "defaultContentAr", "defaultContentEn", "defaultConfig", status, "updatedById", "updatedAt"
)
SELECT gen_random_uuid()::text, 'blog_index.blog_listing.blogsFeatured',
  'مقال مميّز', 'Featured Article', b.category, 'blogsFeatured', b."widgetDefinitionId",
  pg_temp.featured_copy(b."defaultContentAr"), pg_temp.featured_copy(b."defaultContentEn"),
  pg_temp.featured_settings(b."defaultConfig"), b.status, b."updatedById", CURRENT_TIMESTAMP
FROM "BlockDefinition" b
WHERE b.key = 'blog_index.blog_listing.blogsIndex'
ON CONFLICT (key) DO NOTHING;

-- Process from the end so the unique template order is always valid.
-- Retain original IDs for grids. Map each new section back to the matching
-- template section, even when a custom page contains multiple grids.
CREATE TEMP TABLE split_sources (
  grid_id text PRIMARY KEY, featured_id text NOT NULL
) ON COMMIT DROP;

DO $split$
DECLARE
  grid_id text;
  needs_split boolean;
  featured "BlockDefinition"%ROWTYPE;
  source record;
  new_section text;
  affected_templates text[] := '{}';
  affected_pages text[] := '{}';
BEGIN
  SELECT id, "catalogRevision" < 2 INTO grid_id, needs_split FROM "BlockDefinition" WHERE key = 'blog_index.blog_listing.blogsIndex';
  IF grid_id IS NULL THEN RETURN; END IF;
  SELECT * INTO STRICT featured FROM "BlockDefinition" WHERE key = 'blog_index.blog_listing.blogsFeatured';

  FOR source IN
    SELECT s.* FROM "TemplateSection" s
    WHERE s."blockDefinitionId" = grid_id
      AND (needs_split OR s.config ? 'featuredLimit'
        OR s."contentAr" ? 'featuredLabel' OR s."contentEn" ? 'featuredLabel')
      AND NOT EXISTS (
      SELECT 1 FROM "TemplateSection" f
      WHERE f."templateId" = s."templateId" AND f."blockDefinitionId" = featured.id
    )
    ORDER BY s."templateId", s.ordering DESC
  LOOP
    -- Move from the highest index down to prevent transient unique collisions.
    FOR new_section IN
      SELECT id FROM "TemplateSection"
      WHERE "templateId" = source."templateId" AND ordering >= source.ordering
      ORDER BY ordering DESC
    LOOP
      UPDATE "TemplateSection" SET ordering = ordering + 1, version = version + 1,
        "updatedAt" = CURRENT_TIMESTAMP WHERE id = new_section;
    END LOOP;
    new_section := gen_random_uuid()::text;
    INSERT INTO "TemplateSection" (
      id, "templateId", "blockDefinitionId", "contentAr", "contentEn", config,
      ordering, status, "isRequired", "updatedAt"
    ) VALUES (
      new_section, source."templateId", featured.id, pg_temp.featured_copy(source."contentAr"),
      pg_temp.featured_copy(source."contentEn"), pg_temp.featured_settings(source.config),
      source.ordering, source.status, false, CURRENT_TIMESTAMP
    );
    INSERT INTO split_sources VALUES (source.id, new_section);
    UPDATE "TemplateSection" SET "contentAr" = "contentAr" - 'featuredLabel',
      "contentEn" = "contentEn" - 'featuredLabel', config = config - 'featuredLimit'
    WHERE id = source.id;
    affected_templates := array_append(affected_templates, source."templateId");
  END LOOP;

  FOR source IN
    SELECT s.* FROM "PageWidget" s
    WHERE s."blockDefinitionId" = grid_id
      AND (needs_split OR s.config ? 'featuredLimit'
        OR s."contentAr" ? 'featuredLabel' OR s."contentEn" ? 'featuredLabel')
      AND NOT EXISTS (
      SELECT 1 FROM "PageWidget" f
      WHERE f."pageId" = s."pageId" AND f."blockDefinitionId" = featured.id
    )
    ORDER BY s."pageId", s.ordering DESC, s.id
  LOOP
    UPDATE "PageWidget" SET ordering = ordering + 1, version = version + 1,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "pageId" = source."pageId" AND ordering >= source.ordering;
    INSERT INTO "PageWidget" (
      id, "pageId", "blockDefinitionId", "widgetDefinitionId", "sourceTemplateId",
      "sourceTemplateSectionId", "contentAr", "contentEn", config, ordering, status, "updatedAt"
    ) VALUES (
      gen_random_uuid()::text, source."pageId", featured.id, featured."widgetDefinitionId",
      source."sourceTemplateId",
      (SELECT m.featured_id FROM split_sources m WHERE m.grid_id = source."sourceTemplateSectionId"),
      pg_temp.featured_copy(source."contentAr"), pg_temp.featured_copy(source."contentEn"),
      pg_temp.featured_settings(source.config), source.ordering, source.status, CURRENT_TIMESTAMP
    );
    UPDATE "PageWidget" SET "contentAr" = "contentAr" - 'featuredLabel',
      "contentEn" = "contentEn" - 'featuredLabel', config = config - 'featuredLimit'
    WHERE id = source.id;
    affected_pages := array_append(affected_pages, source."pageId");
  END LOOP;

  UPDATE "Page" p SET version = p.version + 1, "updatedAt" = CURRENT_TIMESTAMP,
    "sourceTemplateRevision" = CASE WHEN p."compositionMode" = 'TEMPLATE'
      AND t.id = ANY(affected_templates) AND p."sourceTemplateRevision" = t.revision
      THEN t.revision + 1 ELSE p."sourceTemplateRevision" END
  FROM "Template" t WHERE t.id = p."sourceTemplateId" AND p.id = ANY(affected_pages);
  UPDATE "Template" SET revision = revision + 1, version = version + 1, "updatedAt" = CURRENT_TIMESTAMP
    WHERE id = ANY(affected_templates);
  UPDATE "BlockDefinition" SET "catalogRevision" = greatest("catalogRevision", 2),
    "defaultContentAr" = "defaultContentAr" - 'featuredLabel',
    "defaultContentEn" = "defaultContentEn" - 'featuredLabel',
    "defaultConfig" = "defaultConfig" - 'featuredLimit',
    version = version + 1, "updatedAt" = CURRENT_TIMESTAMP
  WHERE id = grid_id AND ("catalogRevision" < 2 OR "defaultConfig" ? 'featuredLimit'
    OR "defaultContentAr" ? 'featuredLabel' OR "defaultContentEn" ? 'featuredLabel');

  IF cardinality(affected_pages) + cardinality(affected_templates) > 0 THEN
    INSERT INTO "AuditLog" (id, action, "entityType", "entityId", metadata)
    VALUES (gen_random_uuid()::text, 'block.featured_split', 'BlockDefinition', featured.id,
            jsonb_build_object('pageSections', cardinality(affected_pages),
                               'templateSections', cardinality(affected_templates)));
  END IF;
END $split$;
DROP FUNCTION pg_temp.featured_copy(jsonb);
DROP FUNCTION pg_temp.featured_settings(jsonb);

-- Copy from one published example of each type, in the destination database.
-- Never use draft pages, never overwrite manually edited library content, and
-- never copy gallery IDs or links from another environment.
WITH candidates AS (
  SELECT DISTINCT ON (p.purpose) p.id, p.purpose, p."titleAr", p."titleEn",
    bp."coverMediaId", bp."excerptAr", bp."excerptEn"
  FROM "Page" p LEFT JOIN "BlogPost" bp ON bp."pageId" = p.id
  WHERE p.purpose IN ('FEATURE_DETAIL','FEATURES_INDEX','BLOG_INDEX','BLOG_POST')
    AND p.status = 'PUBLISHED'
    AND (p.purpose <> 'BLOG_POST' OR bp.status = 'PUBLISHED')
  ORDER BY p.purpose,
    EXISTS (SELECT FROM "PageWidget" w WHERE w."pageId" = p.id AND w.status = 'ACTIVE'
      AND (w.config->>'featureDetailLayout' = 'v1'
        OR (w."contentAr"->'figures'->0 IS NOT NULL AND w."contentEn"->'figures'->0 IS NOT NULL))) DESC,
    p.ordering, p."createdAt", p.id
), samples AS (
  SELECT DISTINCT ON (b.id) b.id, w."contentAr", w."contentEn", w.config,
    c."coverMediaId", c."titleAr", c."titleEn", c."excerptAr", c."excerptEn"
  FROM candidates c
  JOIN "PageWidget" w ON w."pageId" = c.id AND w.status = 'ACTIVE'
  JOIN "BlockDefinition" b ON b.id = w."blockDefinitionId"
  WHERE split_part(b.key, '.', 1) = lower(c.purpose::text)
    AND b."updatedById" IS NULL
    AND (b."defaultContentEn"->>'taskedinSeedPlaceholder' = 'true'
      OR b."defaultConfig"->>'localPlaceholder' = 'true'
      OR (b.key = 'blog_post.inner_hero.default' AND b.version = 1
          AND b."defaultContentEn"->>'description' LIKE 'Local development placeholder.%')
      OR (b.key = 'blog_index.blog_listing.blogsFeatured' AND b.version = 1))
    AND NOT (w."contentEn" ? 'taskedinSeedPlaceholder' OR w."contentAr" ? 'taskedinSeedPlaceholder')
  ORDER BY b.id, w.ordering, w.id
), resolved AS (
  SELECT s.id,
    CASE WHEN b.key = 'blog_post.inner_hero.default' THEN s."contentAr" || jsonb_build_object(
      'titleOverride', coalesce(nullif(s."contentAr"->>'titleOverride',''), s."titleAr"),
      'descriptionOverride', coalesce(nullif(s."contentAr"->>'descriptionOverride',''), s."excerptAr", s."contentAr"->>'description',''))
      ELSE s."contentAr" END AS ar,
    CASE WHEN b.key = 'blog_post.inner_hero.default' THEN s."contentEn" || jsonb_build_object(
      'titleOverride', coalesce(nullif(s."contentEn"->>'titleOverride',''), s."titleEn"),
      'descriptionOverride', coalesce(nullif(s."contentEn"->>'descriptionOverride',''), s."excerptEn", s."contentEn"->>'description',''))
      ELSE s."contentEn" END AS en,
    CASE WHEN b.key = 'blog_post.inner_hero.default' THEN coalesce(s.config,'{}'::jsonb) ||
      jsonb_strip_nulls(jsonb_build_object('mediaId', coalesce(nullif(s.config->>'mediaId',''), s."coverMediaId")))
      ELSE s.config END - 'seedMigrations' - 'localPlaceholder' AS settings
  FROM samples s JOIN "BlockDefinition" b ON b.id = s.id
)
UPDATE "BlockDefinition" b SET "defaultContentAr"=s.ar, "defaultContentEn"=s.en, "defaultConfig"=s.settings,
  version = b.version + 1, "updatedAt"=CURRENT_TIMESTAMP
FROM resolved s WHERE b.id=s.id AND
  (b."defaultContentAr", b."defaultContentEn", b."defaultConfig") IS DISTINCT FROM (s.ar, s.en, s.settings);

-- Frozen bilingual catalogue snapshot. Only labels and descriptions change here.
WITH labels(key, ar, en, about_ar, about_en) AS (
  VALUES
    ('home.hero.homeHeroV2', 'مقدمة بأجهزة', 'Device Hero', 'عنوان وإجراءات فوق عرض أجهزة ممتد بعرض القسم.', 'Place a headline and actions above a panoramic device image.'),
    ('home.cards_grid.showcaseSlider', 'شريط بطاقات مصوّرة', 'Image Carousel', 'بطاقات مرتبطة بالخصائص مع تحكم في التنقل والتشغيل.', 'Swipe through feature cards with navigation and playback controls.'),
    ('home.cards_grid.featuresWheelV2', 'عجلة بطاقات', 'Card Wheel', 'تبديل البطاقة النشطة بالتمرير مع عرض متراص للشاشات الصغيرة.', 'Move between linked cards by scrolling.'),
    ('home.benefits.mediaSplit', 'صورة وقائمة تحقق', 'Checklist Split', 'وسائط بجوار نقاط تحمل علامات تحقق وإجراء.', 'Place a checklist and action alongside an image.'),
    ('home.benefits.editorialFeature', 'صورة وقائمة مرقمة', 'Numbered Split', 'قائمة مرتبة وصورة، مع مساحة لمؤشرات اختيارية.', 'Pair an image with numbered points and optional metrics.'),
    ('home.feature_listing.capabilityColumns', 'أعمدة بطاقات متوسعة', 'Expanding Cards', 'أعمدة تظهر تفاصيل بطاقة الخاصية المختارة من السجل المرتبط.', 'Expand columns to show details from selected feature pages.'),
    ('home.feature_listing.useCasesSlider', 'شريط صور خلفية', 'Backdrop Carousel', 'بطاقات عريضة متتابعة بنص فوق الصورة وأدوات تنقّل.', 'Browse wide cards with text over background images.'),
    ('home.pricing_teaser.default', 'باقات وعروض', 'Plan Offers', 'مجموعة باقات مختصرة بوسائل تبديل الفوترة وإظهار العروض عند توافرها.', 'Show plan cards with billing options and promotional details.'),
    ('home.cards_grid.solutionTabs', 'تبويبات بشرائح', 'Tabbed Slides', 'لكل تبويب شرائح بمحتوى وصور ووجهة يمكن تحريرها.', 'Group editable image and text slides under tabs.'),
    ('home.app_store_links.mobileShowcase', 'هاتف ورمز QR', 'Phone and QR', 'صورة هاتف تفاعلية ونص وزرّا المتجرين وبطاقة مسح.', 'Show a phone beside store badges and a download code.'),
    ('home.logo_grid.integrationsOrbit', 'مدار شعارات', 'Logo Orbit', 'عناصر موزّعة حول محور بصري مع عنوان وإجراء.', 'Arrange logos around a central mark.'),
    ('home.logo_grid.default', 'شعارات ومؤشرات', 'Logos and Metrics', 'شبكة شعارات مع صف مؤشرات قابل للتحرير.', 'Pair a grid of logos with a row of metrics.'),
    ('home.cards_grid.testimonialCarousel', 'شريط اقتباسات', 'Quote Carousel', 'شرائح اقتباسات تعرض النص وبيانات صاحب الاقتباس.', 'Cycle through quotes with speaker details.'),
    ('home.blog_listing.default', 'بطاقات مقالات', 'Article Cards', 'بطاقات صور وملخصات من المقالات، مع رابط لعرض المزيد.', 'Display a short selection of posts and a link to more.'),
    ('home.company_profile_download.default', 'شريط تنزيل ملف', 'File Download', 'هوية بصرية وعنوان ووصف وإجراء تنزيل.', 'Display a brand mark, file description and download button.'),
    ('home.faq_accordion.default', 'أسئلة بمقدمة جانبية', 'Split Accordion', 'مجموعة مختارة من الأسئلة مع مقدمة ورابط لعرض المزيد.', 'Place selected expandable answers beside a short introduction.'),
    ('home.app_store_links.storeDownload', 'عرض أجهزة عريض', 'Wide Device View', 'عنوان ووصف فوق صورة عريضة للأجهزة مع تأثير ضوئي.', 'Display a wide device image over an animated backdrop.'),
    ('home.cta_banner.default', 'دعوة بقائمة', 'List Banner', 'عنوان وعناصر مختصرة وعمود إجراءات مع ملاحظة.', 'Place a short list and supporting note beside the actions.'),
    ('about.inner_hero.aboutHero', 'مقدمة مقسومة', 'Split Hero', 'منطقة نص وإجراءات بجوار وسائط مستقلة.', 'Place two actions and introductory text beside an image.'),
    ('about.cards_grid.aboutReasons', 'بطاقات بحافة ملوّنة', 'Accent Cards', 'شبكة بعمودين على الشاشة الواسعة، مع أيقونة وحافة مميّزة أعلى كل بطاقة.', 'Two columns of cards with a colored top edge.'),
    ('about.how_it_works.aboutOriginTimeline', 'خط زمني مصوّر', 'Visual Timeline', 'تواريخ ومحطات متتابعة يرافق كلًّا منها نص ووسائط.', 'Browse dated milestones with images and descriptions.'),
    ('about.rich_text.aboutStory', 'نص مع خطوات', 'Text and Steps', 'عمود للنص والنقاط يقابله تسلسل مرتب.', 'Place numbered steps beside a paragraph and bullets.'),
    ('about.cards_grid.aboutPrinciples', 'شبكة أيقونات', 'Icon Grid', 'عنوان ونص لكل بطاقة من دون ظل، في ثلاثة أعمدة على الشاشات الواسعة.', 'Flat cards with icons, headings and text.'),
    ('about.media_gallery.aboutProductSpotlight', 'صورة مع نقاط', 'Image Callouts', 'صورة بارزة وقائمة نقاط قصيرة وأزرار.', 'Pair a large image with callouts and actions.'),
    ('about.cards_grid.aboutCapabilities', 'أعمدة صور متوسعة', 'Expanding Images', 'بطاقات قابلة للتوسّع تكشف وصفًا وصورة، مع إجراء عام للمجموعة.', 'Expand each column to reveal its image and description.'),
    ('about.cards_grid.aboutResults', 'بطاقات أرقام', 'Metric Tiles', 'قيمة بارزة وشرح قصير في بطاقات متراصة، مع حالة خالية عند غياب البيانات.', 'Highlight metrics with a short caption for each value.'),
    ('about.logo_grid.aboutBrands', 'شريط شعارات', 'Logo Strip', 'صف متحرّك من الشعارات، مع حالة خالية عند غيابها.', 'Display a scrolling row of brand marks.'),
    ('about.cta_banner.aboutCta', 'دعوة بشارات', 'Badge Banner', 'نص بجوار مجموعة أزرار وشارات قصيرة.', 'Pair a message with buttons and supporting badges.'),
    ('features_index.inner_hero.featuresIndexHero', 'مقدمة برابط للدليل', 'Directory Hero', 'عنوان ووسائط اختيارية وزر انتقال إلى دليل البطاقات عندما يكون متاحًا.', 'Add an optional preview and a jump to the directory.'),
    ('features_index.feature_listing.featuresIndexGrid', 'دليل بطاقات', 'Card Directory', 'بطاقات ديناميكية للخصائص المنشورة والمسموح بعرضها، مع بحث وتصفية.', 'Search and filter published feature cards by category.'),
    ('features_index.cta_banner.featuresIndex', 'دعوة بأزرار جانبية', 'Side Actions', 'لوحة محدّدة الحواف، تضم نصًا وأزرارًا بجانبه على الشاشات الواسعة.', 'Place actions beside a message in a tinted panel.'),
    ('feature_detail.feature_detail_hero.featureDetailHero', 'مقدمة بعناصر ثقة', 'Trust Hero', 'عنوان ووسائط وأزرار وعناصر ثقة يتغيّر توزيعها حسب نمط العرض.', 'Arrange text, media, actions and trust items using the selected layout.'),
    ('feature_detail.problem_solved.featureDetailProblem', 'شبكة خمس بطاقات', 'Five-Card Grid', 'خمس بطاقات لكل منها أيقونة وعنوان وشرح.', 'Present five short points with an icon and heading for each.'),
    ('feature_detail.how_it_works.featureDetailProcess', 'خطوات متسلسلة', 'Step Sequence', 'خمس خطوات، يختلف اتجاه عرضها حسب التخطيط والمساحة.', 'Arrange five numbered steps horizontally or vertically.'),
    ('feature_detail.benefits.featureDetailBenefits', 'شبكتان مترابطتان', 'Paired Grids', 'شبكتان تعرضان ست فوائد وستة استخدامات للفرق مع أيقونات.', 'Group six benefits and six team use cases in two icon grids.'),
    ('feature_detail.media_gallery.featureDetailMedia', 'معرض صور مشروحة', 'Captioned Gallery', 'ثلاث صور مع وصف لكل منها، في شبكة أو عرض بارز أو تبويبات.', 'Show three annotated images in a grid, spotlight or tabs.'),
    ('feature_detail.feature_listing.featureDetailRelated', 'بطاقات صفحات مرتبطة', 'Related Page Cards', 'اختيار أربع صفحات خصائص لعرض بطاقاتها، مع إخفاء ما لا يصلح للنشر.', 'Choose four feature pages and show the published links.'),
    ('feature_detail.cta_banner.featureDetailCta', 'دعوة بعناصر ثقة', 'Trust Banner', 'عنوان ووصف وإجراءات ونقاط ثقة بأيقونات.', 'Combine actions with a row of reassuring icon labels.'),
    ('blog_index.inner_hero.blogsIndexHero', 'مقدمة بصورة جانبية', 'Side Image Hero', 'نص وصورة أو مساحة بديلة وإجراء رئيسي.', 'Place an image beside introductory text and one action.'),
    ('blog_index.blog_listing.blogsFeatured', 'مقال مميّز', 'Featured Article', 'شريط مستقل للمقالات المميّزة يتيح تعديل العنوان وعدد المقالات ونص الرابط.', 'Highlight selected posts in a separate article rail.'),
    ('blog_index.blog_listing.blogsIndex', 'شبكة المقالات', 'Article Grid', 'شبكة مقالات مع بحث وتصنيفات ووسوم وتنقّل بين الصفحات.', 'Browse posts by search, category, tag and page.'),
    ('blog_index.cta_banner.blogsIndexCta', 'دعوة وسطية', 'Centered Banner', 'عنوان ووصف في المنتصف تليهما إجراءات مرتبطة بوجهات مُدارة.', 'Center a wide headline, description and two actions.'),
    ('blog_post.inner_hero.default', 'غلاف المقال', 'Article Cover', 'صورة غلاف بجوار العنوان والملخص ومسار التصفح وبيانات النشر.', 'Show a cover, headline, summary and publication details.'),
    ('blog_post.blog_post_content.default', 'متن المقال', 'Article Body', 'نص منسّق وصور بين الفقرات مع فهرس ووسوم ونسخ الرابط حسب الإعدادات.', 'Format text, insert images and configure contents, tags and link sharing.'),
    ('pricing.inner_hero.pricingHero', 'مقدمة نصية', 'Text Hero', 'عنوان رئيسي ووصف وتمهيد اختياري من دون وسائط.', 'Show a heading, introduction and optional eyebrow.'),
    ('pricing.pricing_plans.pricingPlans', 'باقات بوحدات', 'Modular Plans', 'عرض تفصيلي للباقات والوحدات وقائمة المزايا وإجراء الباقة.', 'Display modules, features, billing choices and plan actions.'),
    ('pricing.comparison_table.pricingComparison', 'جدول مقارنة', 'Comparison Table', 'مقارنة القيم بين الباقات صفًّا بصف مع تمرير أفقي.', 'Compare plan features in a scrollable table.'),
    ('pricing.how_it_works.pricingExplainer', 'خطوات بأيقونات', 'Icon Steps', 'كل خطوة تحمل رقمًا وأيقونة وعنوانًا وشرحًا قصيرًا.', 'Present numbered steps with a symbol and short explanation.'),
    ('pricing.faq_accordion.pricingFaq', 'أسئلة حسب الفئة', 'Category Accordion', 'إجابات قابلة للفتح من فئة محددة من الأسئلة.', 'Show expandable answers from a selected category.'),
    ('pricing.cta_banner.pricingCta', 'شريط إجراءات', 'Action Bar', 'النص عند طرف والأزرار عند الطرف الآخر، وتتراص على الشاشات الصغيرة.', 'Align the message and actions at opposite ends.'),
    ('contact.inner_hero.contactHero', 'مقدمة بنموذج مرتبط', 'Form Link Hero', 'وصف وصورة، مع إجراء ينتقل إلى النموذج داخل الصفحة.', 'Introduce a form with a visual and a jump link.'),
    ('contact.contact_info.contactDetails', 'بطاقات التواصل', 'Contact Cards', 'بيانات اتصال قابلة للنقر، وشريط للدعم وقنوات التواصل.', 'Present contact methods, support and social links.'),
    ('contact.service_request_form.contactServiceRequest', 'نموذج طلب', 'Request Form', 'حقول طلب منظّمة مع رسائل النجاح والخطأ ومعلومات مساندة.', 'Collect requests with an information panel and feedback messages.'),
    ('contact.cards_grid.contactHelpPaths', 'بطاقات روابط', 'Link Cards', 'بطاقات توجيه مختصرة بأيقونة ونص ووجهة لكل بطاقة.', 'Give each card an icon, short explanation and destination.'),
    ('faq.inner_hero.faqsHero', 'مقدمة بلوحة حالة', 'Status Panel Hero', 'نص بجوار نموذج توضيحي للوحة فيها مؤشرات وصفوف.', 'Pair introductory text with a decorative status panel.'),
    ('faq.faq_accordion.faqsDirectory', 'دليل أسئلة', 'Question Directory', 'بحث وتصنيفات وعدّاد نتائج وإجابات قابلة للفتح وروابط ذات صلة.', 'Search and filter collapsible answers by category.'),
    ('faq.cards_grid.faqsNextSteps', 'بطاقات إجراءات', 'Action Cards', 'بطاقات تختصر الخطوة التالية وتتيح اختيار وجهة لكل عنصر.', 'Give each icon card a separate action.'),
    ('faq.cta_banner.faqsCta', 'دعوة متباينة', 'Contrast Banner', 'عنوان ووصف مختصر فوق إجراءين متباينين.', 'Show a short message above two contrasting actions.'),
    ('onboarding.inner_hero.onboardingHero', 'مقدمة بمشغّل', 'Player Hero', 'وسائط بجوار النص مع رسم مشغّل بديل عند غياب الصورة.', 'Pair text with a media preview or a player illustration.'),
    ('onboarding.cards_grid.onboardingLearningPath', 'مسار بطاقات', 'Card Path', 'تسلسل بصري من بطاقات مرقّمة مع رمز ونص في كل بطاقة.', 'Lead readers through a sequence of numbered icon cards.'),
    ('onboarding.onboarding_videos.onboardingLibrary', 'مكتبة فيديو', 'Video Library', 'فيديو بارز، فئات وبحث ونتائج وحالات فارغة داخل القسم نفسه.', 'Combine a featured video with a searchable catalog.'),
    ('onboarding.cta_banner.onboardingCta', 'دعوة متدرّجة', 'Gradient Banner', 'عنوان ووصف وأزرار بخلفية متدرّجة ودوائر زخرفية.', 'Center text and buttons on a gradient with decorative rings.'),
    ('policy.inner_hero.policyHero', 'مقدمة بتواريخ', 'Dated Hero', 'عنوان ومسار تنقّل وبيانات اللغة وتواريخ السريان والتحديث.', 'Display breadcrumbs, language, effective date and last update.'),
    ('policy.policy_rich_text.policyDocument', 'مستند بفهرس', 'Indexed Document', 'محتوى منسّق وعناوين وفهرس وحالة اعتماد، مع نص مستقل لكل لغة.', 'Format a document with a contents panel and optional notice.'),
    ('policy.cards_grid.policyRelated', 'روابط بأسهم', 'Arrow Links', 'مجموعة بطاقات للانتقال إلى صفحات داخلية ذات صلة.', 'Show internal page links with directional arrows.'),
    ('policy.cta_banner.policyCta', 'دعوة بزر واحد', 'Single Action', 'عنوان ووصف وإجراء واحد ضمن لوحة ذات إطار.', 'Place one action beside a title and description.'),
    ('not_found.status_message.default', 'رسالة حالة', 'Status Message', 'رمز أو تسمية حالة وعنوان ووصف ووجهة رجوع.', 'Display a status, explanation and return link.'),
    ('global.custom_code.sandboxed', 'كود معزول', 'Code Embed', 'مساحة معزولة لمحتوى HTML وCSS وJavaScript وفق ضوابط النظام.', 'Run approved HTML, CSS and JavaScript in an isolated frame.')
)
UPDATE "BlockDefinition" b SET "nameAr"=l.ar, "nameEn"=l.en, "descriptionAr"=l.about_ar,
  "descriptionEn"=l.about_en, "updatedAt"=CURRENT_TIMESTAMP, version=b.version+1
FROM labels l WHERE b.key=l.key AND
  (b."nameAr", b."nameEn", b."descriptionAr", b."descriptionEn")
    IS DISTINCT FROM (l.ar, l.en, l.about_ar, l.about_en);

COMMIT;
