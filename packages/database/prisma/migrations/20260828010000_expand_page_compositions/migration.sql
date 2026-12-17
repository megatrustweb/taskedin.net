-- Expand the legacy widget/template model into normalized block compositions.
-- Legacy columns and permissions remain available until the guarded contract migration.

CREATE TYPE "PagePurpose" AS ENUM (
  'HOME',
  'STANDARD',
  'ABOUT',
  'FEATURES_INDEX',
  'FEATURE_DETAIL',
  'BLOG_INDEX',
  'BLOG_POST',
  'PRICING',
  'CONTACT',
  'FAQ',
  'ONBOARDING',
  'POLICY',
  'NOT_FOUND'
);

CREATE TYPE "PageCompositionMode" AS ENUM ('TEMPLATE', 'CUSTOM');

ALTER TABLE "Template"
ADD COLUMN "descriptionAr" TEXT,
ADD COLUMN "descriptionEn" TEXT,
ADD COLUMN "purpose" "PagePurpose",
ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "Page"
ADD COLUMN "purpose" "PagePurpose",
ADD COLUMN "sourceTemplateId" TEXT,
ADD COLUMN "sourceTemplateRevision" INTEGER,
ADD COLUMN "compositionMode" "PageCompositionMode" NOT NULL DEFAULT 'TEMPLATE',
ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "PageWidget"
ADD COLUMN "blockDefinitionId" TEXT,
ADD COLUMN "sourceTemplateId" TEXT,
ADD COLUMN "sourceTemplateSectionId" TEXT,
ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "createdById" TEXT,
ADD COLUMN "updatedById" TEXT;

CREATE TABLE "BlockDefinition" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "nameAr" TEXT NOT NULL,
  "nameEn" TEXT NOT NULL,
  "descriptionAr" TEXT,
  "descriptionEn" TEXT,
  "category" TEXT NOT NULL,
  "styleKey" TEXT NOT NULL,
  "widgetDefinitionId" TEXT NOT NULL,
  "defaultContentAr" JSONB NOT NULL,
  "defaultContentEn" JSONB NOT NULL,
  "defaultConfig" JSONB,
  "status" "WidgetStatus" NOT NULL DEFAULT 'ACTIVE',
  "catalogRevision" INTEGER NOT NULL DEFAULT 1,
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdById" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "BlockDefinition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TemplateSection" (
  "id" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "blockDefinitionId" TEXT NOT NULL,
  "contentAr" JSONB NOT NULL,
  "contentEn" JSONB NOT NULL,
  "config" JSONB,
  "ordering" INTEGER NOT NULL DEFAULT 0,
  "status" "WidgetStatus" NOT NULL DEFAULT 'ACTIVE',
  "isRequired" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdById" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "TemplateSection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BlockDefinition_key_key" ON "BlockDefinition"("key");
CREATE INDEX "BlockDefinition_category_status_idx" ON "BlockDefinition"("category", "status");
CREATE INDEX "BlockDefinition_widgetDefinitionId_idx" ON "BlockDefinition"("widgetDefinitionId");
CREATE UNIQUE INDEX "TemplateSection_templateId_ordering_key" ON "TemplateSection"("templateId", "ordering");
CREATE INDEX "TemplateSection_templateId_ordering_idx" ON "TemplateSection"("templateId", "ordering");
CREATE INDEX "TemplateSection_blockDefinitionId_idx" ON "TemplateSection"("blockDefinitionId");
CREATE INDEX "Template_purpose_status_idx" ON "Template"("purpose", "status");
CREATE INDEX "Page_sourceTemplateId_idx" ON "Page"("sourceTemplateId");
CREATE INDEX "Page_purpose_status_idx" ON "Page"("purpose", "status");
CREATE INDEX "Page_compositionMode_idx" ON "Page"("compositionMode");
CREATE INDEX "PageWidget_blockDefinitionId_idx" ON "PageWidget"("blockDefinitionId");
CREATE INDEX "PageWidget_sourceTemplateId_idx" ON "PageWidget"("sourceTemplateId");
CREATE INDEX "PageWidget_sourceTemplateSectionId_idx" ON "PageWidget"("sourceTemplateSectionId");

ALTER TABLE "BlockDefinition"
ADD CONSTRAINT "BlockDefinition_widgetDefinitionId_fkey"
FOREIGN KEY ("widgetDefinitionId") REFERENCES "WidgetDefinition"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TemplateSection"
ADD CONSTRAINT "TemplateSection_templateId_fkey"
FOREIGN KEY ("templateId") REFERENCES "Template"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TemplateSection"
ADD CONSTRAINT "TemplateSection_blockDefinitionId_fkey"
FOREIGN KEY ("blockDefinitionId") REFERENCES "BlockDefinition"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Page"
ADD CONSTRAINT "Page_sourceTemplateId_fkey"
FOREIGN KEY ("sourceTemplateId") REFERENCES "Template"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PageWidget"
ADD CONSTRAINT "PageWidget_blockDefinitionId_fkey"
FOREIGN KEY ("blockDefinitionId") REFERENCES "BlockDefinition"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PageWidget"
ADD CONSTRAINT "PageWidget_sourceTemplateId_fkey"
FOREIGN KEY ("sourceTemplateId") REFERENCES "Template"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PageWidget"
ADD CONSTRAINT "PageWidget_sourceTemplateSectionId_fkey"
FOREIGN KEY ("sourceTemplateSectionId") REFERENCES "TemplateSection"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "key", "description", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'blocks.read', 'View the Blocks Library and block defaults.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'blocks.write', 'Edit Blocks Library defaults.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

UPDATE "Template"
SET "purpose" = CASE "key"
  WHEN 'home_template' THEN 'HOME'::"PagePurpose"
  WHEN 'about_template' THEN 'ABOUT'::"PagePurpose"
  WHEN 'features_index_template' THEN 'FEATURES_INDEX'::"PagePurpose"
  WHEN 'feature_detail_template' THEN 'FEATURE_DETAIL'::"PagePurpose"
  WHEN 'blog_index_template' THEN 'BLOG_INDEX'::"PagePurpose"
  WHEN 'blog_post_template' THEN 'BLOG_POST'::"PagePurpose"
  WHEN 'pricing_template' THEN 'PRICING'::"PagePurpose"
  WHEN 'contact_template' THEN 'CONTACT'::"PagePurpose"
  WHEN 'faq_template' THEN 'FAQ'::"PagePurpose"
  WHEN 'onboarding_template' THEN 'ONBOARDING'::"PagePurpose"
  WHEN 'policy_template' THEN 'POLICY'::"PagePurpose"
  WHEN 'not_found_template' THEN 'NOT_FOUND'::"PagePurpose"
  ELSE 'STANDARD'::"PagePurpose"
END;

UPDATE "Page" AS page
SET
  "purpose" = template."purpose",
  "sourceTemplateId" = template."id",
  "sourceTemplateRevision" = template."revision"
FROM "Template" AS template
WHERE template."id" = page."templateId";

CREATE FUNCTION taskedin_presentation_preset(config JSONB)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE
    WHEN jsonb_typeof(config #> '{presentation,preset}') = 'string'
      THEN config #>> '{presentation,preset}'
    ELSE 'default'
  END
$$;

CREATE FUNCTION taskedin_block_identity(
  purpose "PagePurpose",
  renderer_key TEXT,
  config JSONB
)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT lower(purpose::TEXT)
    || '.' || renderer_key
    || '.' || taskedin_presentation_preset(config)
$$;

WITH semantic_blocks("key", "nameEn", "nameAr") AS (
  VALUES
    ('home.hero.homeHeroV2', 'Home Hero — Device Showcase', 'واجهة الرئيسية — عرض الجهاز'),
    ('home.cards_grid.showcaseSlider', 'Product Showcase Slider', 'شريط عرض المنتج'),
    ('home.cards_grid.featuresWheelV2', 'Features Wheel V2', 'عجلة المميزات V2'),
    ('home.cards_grid.featuresWheelV3', 'Features V3', 'المميزات V3'),
    ('home.benefits.mediaSplit', 'Benefits — Media Split', 'الفوائد — تقسيم الوسائط'),
    ('home.benefits.editorialFeature', 'Editorial Feature', 'ميزة تحريرية'),
    ('home.feature_listing.capabilityColumns', 'Capability Columns', 'أعمدة القدرات'),
    ('home.feature_listing.useCasesSlider', 'Use Cases Slider', 'شريط حالات الاستخدام'),
    ('home.pricing_teaser.default', 'Pricing Teaser', 'لمحة عن الأسعار'),
    ('home.cards_grid.solutionTabs', 'Solution Tabs', 'تبويبات الحلول'),
    ('home.app_store_links.mobileShowcase', 'Mobile App Showcase', 'عرض تطبيق الجوال'),
    ('home.logo_grid.integrationsOrbit', 'Integrations Orbit', 'مدار التكاملات'),
    ('home.logo_grid.default', 'Customer Logo Grid', 'شبكة شعارات العملاء'),
    ('home.cards_grid.testimonialCarousel', 'Testimonials Carousel', 'شريط آراء العملاء'),
    ('home.blog_listing.default', 'Home Blog Listing', 'قائمة مدونة الرئيسية'),
    ('home.company_profile_download.default', 'Company Profile Download', 'تنزيل ملف الشركة'),
    ('home.faq_accordion.default', 'Home FAQ Accordion', 'أسئلة الرئيسية الشائعة'),
    ('home.app_store_links.storeDownload', 'App Store Download', 'تنزيل التطبيق من المتاجر'),
    ('home.cta_banner.default', 'Home CTA Banner', 'دعوة الإجراء الرئيسية'),
    ('about.inner_hero.aboutHero', 'About Hero', 'واجهة من نحن'),
    ('about.cards_grid.aboutReasons', 'About Reasons', 'أسباب اختيار تاسكدإن'),
    ('about.how_it_works.aboutOriginTimeline', 'Origin Timeline', 'الخط الزمني للنشأة'),
    ('about.rich_text.aboutStory', 'About Story', 'قصة تاسكدإن'),
    ('about.cards_grid.aboutPrinciples', 'Company Principles', 'مبادئ الشركة'),
    ('about.media_gallery.aboutProductSpotlight', 'Product Spotlight', 'تسليط الضوء على المنتج'),
    ('about.cards_grid.aboutCapabilities', 'About Capabilities', 'قدرات تاسكدإن'),
    ('about.cards_grid.aboutResults', 'About Results', 'نتائج تاسكدإن'),
    ('about.logo_grid.aboutBrands', 'Trusted Brands', 'العلامات الموثوقة'),
    ('about.cta_banner.aboutCta', 'About CTA Banner', 'دعوة إجراء من نحن'),
    ('features_index.inner_hero.featuresIndexHero', 'Features Index Hero', 'واجهة قائمة المميزات'),
    ('features_index.feature_listing.featuresIndexGrid', 'Features Index Grid', 'شبكة قائمة المميزات'),
    ('features_index.cta_banner.featuresIndex', 'Features Index CTA', 'دعوة إجراء قائمة المميزات'),
    ('feature_detail.feature_detail_hero.default', 'Feature Detail Hero', 'واجهة تفاصيل الميزة'),
    ('feature_detail.problem_solved.default', 'Problem Solved', 'المشكلة التي تعالجها الميزة'),
    ('feature_detail.how_it_works.default', 'Feature How It Works', 'كيفية عمل الميزة'),
    ('feature_detail.benefits.default', 'Feature Benefits', 'فوائد الميزة'),
    ('feature_detail.cta_banner.default', 'Feature Detail CTA', 'دعوة إجراء تفاصيل الميزة'),
    ('blog_index.inner_hero.blogsIndexHero', 'Blogs Index Hero', 'واجهة قائمة المدونة'),
    ('blog_index.blog_listing.blogsIndex', 'Blogs Index Listing', 'قائمة مقالات المدونة'),
    ('blog_index.cta_banner.blogsIndexCta', 'Blogs Index CTA', 'دعوة إجراء المدونة'),
    ('blog_post.inner_hero.default', 'Blog Post Hero', 'واجهة المقال'),
    ('blog_post.blog_post_content.default', 'Blog Post Content', 'محتوى المقال'),
    ('pricing.inner_hero.pricingHero', 'Pricing Hero', 'واجهة الأسعار'),
    ('pricing.pricing_plans.pricingPlans', 'Pricing Plans', 'خطط الأسعار'),
    ('pricing.comparison_table.pricingComparison', 'Pricing Comparison', 'مقارنة الأسعار'),
    ('pricing.how_it_works.pricingExplainer', 'Pricing Explainer', 'شرح الأسعار'),
    ('pricing.faq_accordion.pricingFaq', 'Pricing FAQ', 'أسئلة الأسعار الشائعة'),
    ('pricing.cta_banner.pricingCta', 'Pricing CTA', 'دعوة إجراء الأسعار'),
    ('contact.inner_hero.contactHero', 'Contact Hero', 'واجهة التواصل'),
    ('contact.contact_info.contactDetails', 'Contact Details', 'بيانات التواصل'),
    ('contact.service_request_form.contactServiceRequest', 'Service Request Form', 'نموذج طلب الخدمة'),
    ('contact.cards_grid.contactHelpPaths', 'Contact Help Paths', 'مسارات المساعدة'),
    ('faq.inner_hero.faqsHero', 'FAQ Hero', 'واجهة الأسئلة الشائعة'),
    ('faq.faq_accordion.faqsDirectory', 'FAQ Directory', 'دليل الأسئلة الشائعة'),
    ('faq.cards_grid.faqsNextSteps', 'FAQ Next Steps', 'الخطوات التالية للأسئلة'),
    ('faq.cta_banner.faqsCta', 'FAQ CTA', 'دعوة إجراء الأسئلة'),
    ('onboarding.inner_hero.onboardingHero', 'Onboarding Hero', 'واجهة دليل الاستخدام'),
    ('onboarding.cards_grid.onboardingLearningPath', 'Learning Path', 'مسار التعلم'),
    ('onboarding.onboarding_videos.onboardingLibrary', 'Onboarding Library', 'مكتبة دليل الاستخدام'),
    ('onboarding.cta_banner.onboardingCta', 'Onboarding CTA', 'دعوة إجراء دليل الاستخدام'),
    ('policy.inner_hero.policyHero', 'Policy Hero', 'واجهة السياسة'),
    ('policy.policy_rich_text.policyDocument', 'Policy Document', 'مستند السياسة'),
    ('policy.cards_grid.policyRelated', 'Related Policies', 'السياسات ذات الصلة'),
    ('policy.cta_banner.policyCta', 'Policy CTA', 'دعوة إجراء السياسة'),
    ('not_found.status_message.default', 'Not Found Status', 'حالة الصفحة غير الموجودة')
),
template_candidates AS (
  SELECT
    taskedin_block_identity(template."purpose", definition."key", item.value -> 'config') AS identity_key,
    definition."id" AS widget_definition_id,
    definition."key" AS renderer_key,
    definition."category" AS category,
    taskedin_presentation_preset(item.value -> 'config') AS preset,
    COALESCE(item.value -> 'contentAr', '{}'::JSONB) AS content_ar,
    COALESCE(item.value -> 'contentEn', '{}'::JSONB) AS content_en,
    item.value -> 'config' AS config,
    CASE
      WHEN item.value ->> 'status' IN ('DRAFT', 'ACTIVE', 'ARCHIVED')
        THEN (item.value ->> 'status')::"WidgetStatus"
      ELSE 'ACTIVE'::"WidgetStatus"
    END AS status,
    0 AS source_priority,
    template."createdAt" AS source_created_at,
    template."id" AS source_id
  FROM "Template" AS template
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(template."defaultWidgets") = 'array' THEN template."defaultWidgets"
      ELSE '[]'::JSONB
    END
  ) WITH ORDINALITY AS item(value, ordering)
  JOIN "WidgetDefinition" AS definition ON definition."key" = item.value ->> 'widgetKey'
  WHERE template."purpose" IS NOT NULL
    AND jsonb_typeof(item.value) = 'object'
),
page_candidates AS (
  SELECT
    taskedin_block_identity(page."purpose", definition."key", page_widget."config") AS identity_key,
    definition."id" AS widget_definition_id,
    definition."key" AS renderer_key,
    definition."category" AS category,
    taskedin_presentation_preset(page_widget."config") AS preset,
    page_widget."contentAr" AS content_ar,
    page_widget."contentEn" AS content_en,
    page_widget."config" AS config,
    page_widget."status" AS status,
    1 AS source_priority,
    page_widget."createdAt" AS source_created_at,
    page_widget."id" AS source_id
  FROM "PageWidget" AS page_widget
  JOIN "Page" AS page ON page."id" = page_widget."pageId"
  JOIN "WidgetDefinition" AS definition ON definition."id" = page_widget."widgetDefinitionId"
  WHERE page."purpose" IS NOT NULL
),
ranked_candidates AS (
  SELECT
    candidates.*,
    row_number() OVER (
      PARTITION BY candidates.identity_key
      ORDER BY candidates.source_priority, candidates.source_created_at, candidates.source_id
    ) AS candidate_rank
  FROM (
    SELECT * FROM template_candidates
    UNION ALL
    SELECT * FROM page_candidates
  ) AS candidates
)
INSERT INTO "BlockDefinition" (
  "id",
  "key",
  "nameAr",
  "nameEn",
  "category",
  "styleKey",
  "widgetDefinitionId",
  "defaultContentAr",
  "defaultContentEn",
  "defaultConfig",
  "status",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  ranked.identity_key,
  COALESCE(
    semantic."nameAr",
    CASE ranked.renderer_key
      WHEN 'hero' THEN 'واجهة رئيسية'
      WHEN 'inner_hero' THEN 'واجهة داخلية'
      WHEN 'rich_text' THEN 'نص منسق'
      WHEN 'cards_grid' THEN 'شبكة بطاقات'
      WHEN 'logo_grid' THEN 'شبكة شعارات'
      WHEN 'feature_listing' THEN 'قائمة المميزات'
      WHEN 'feature_detail_hero' THEN 'واجهة تفاصيل الميزة'
      WHEN 'problem_solved' THEN 'المشكلة المعالجة'
      WHEN 'how_it_works' THEN 'كيفية العمل'
      WHEN 'benefits' THEN 'الفوائد'
      WHEN 'media_gallery' THEN 'معرض الوسائط'
      WHEN 'pricing_teaser' THEN 'لمحة الأسعار'
      WHEN 'pricing_plans' THEN 'خطط الأسعار'
      WHEN 'comparison_table' THEN 'جدول المقارنة'
      WHEN 'faq_accordion' THEN 'قائمة الأسئلة الشائعة'
      WHEN 'blog_listing' THEN 'قائمة المدونة'
      WHEN 'blog_post_content' THEN 'محتوى المقال'
      WHEN 'cta_banner' THEN 'دعوة إجراء'
      WHEN 'contact_info' THEN 'بيانات التواصل'
      WHEN 'service_request_form' THEN 'نموذج طلب الخدمة'
      WHEN 'app_store_links' THEN 'روابط متاجر التطبيقات'
      WHEN 'company_profile_download' THEN 'تنزيل ملف الشركة'
      WHEN 'our_platforms' THEN 'منصاتنا'
      WHEN 'onboarding_videos' THEN 'فيديوهات دليل الاستخدام'
      WHEN 'policy_rich_text' THEN 'مستند السياسة'
      WHEN 'status_message' THEN 'رسالة حالة'
    END || CASE WHEN ranked.preset = 'default' THEN '' ELSE ' — ' || ranked.preset END
  ),
  COALESCE(
    semantic."nameEn",
    initcap(replace(ranked.renderer_key, '_', ' '))
      || CASE WHEN ranked.preset = 'default' THEN '' ELSE ' — ' || ranked.preset END
  ),
  ranked.category,
  ranked.preset,
  ranked.widget_definition_id,
  ranked.content_ar,
  ranked.content_en,
  ranked.config,
  ranked.status,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM ranked_candidates AS ranked
LEFT JOIN semantic_blocks AS semantic ON semantic."key" = ranked.identity_key
WHERE ranked.candidate_rank = 1
ON CONFLICT ("key") DO NOTHING;

WITH structured_template_items AS (
  SELECT
    template."id" AS template_id,
    definition."key" AS renderer_key,
    item.value,
    (item.ordering - 1)::INTEGER AS ordering
  FROM "Template" AS template
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(template."defaultWidgets") = 'array' THEN template."defaultWidgets"
      ELSE '[]'::JSONB
    END
  ) WITH ORDINALITY AS item(value, ordering)
  JOIN "WidgetDefinition" AS definition ON definition."key" = item.value ->> 'widgetKey'
  WHERE template."purpose" IS NOT NULL
    AND jsonb_typeof(item.value) = 'object'
),
structured_sections AS (
  SELECT
    item.template_id,
    block."id" AS block_definition_id,
    COALESCE(item.value -> 'contentAr', '{}'::JSONB) AS content_ar,
    COALESCE(item.value -> 'contentEn', '{}'::JSONB) AS content_en,
    item.value -> 'config' AS config,
    item.ordering,
    CASE
      WHEN item.value ->> 'status' IN ('DRAFT', 'ACTIVE', 'ARCHIVED')
        THEN (item.value ->> 'status')::"WidgetStatus"
      ELSE 'ACTIVE'::"WidgetStatus"
    END AS status,
    COALESCE(template."requiredWidgets", '[]'::JSONB) @> to_jsonb(ARRAY[item.renderer_key]) AS is_required
  FROM structured_template_items AS item
  JOIN "Template" AS template ON template."id" = item.template_id
  JOIN "BlockDefinition" AS block
    ON block."key" = taskedin_block_identity(
      template."purpose",
      item.renderer_key,
      item.value -> 'config'
    )
),
oldest_template_pages AS (
  SELECT DISTINCT ON (page."sourceTemplateId")
    page."id" AS page_id,
    page."sourceTemplateId" AS template_id
  FROM "Page" AS page
  WHERE page."sourceTemplateId" IS NOT NULL
  ORDER BY page."sourceTemplateId", page."createdAt", page."id"
),
fallback_sections AS (
  SELECT
    source_page.template_id,
    block."id" AS block_definition_id,
    page_widget."contentAr" AS content_ar,
    page_widget."contentEn" AS content_en,
    page_widget."config" AS config,
    page_widget."ordering" AS ordering,
    page_widget."status" AS status,
    COALESCE(template."requiredWidgets", '[]'::JSONB) @> to_jsonb(ARRAY[definition."key"]) AS is_required
  FROM oldest_template_pages AS source_page
  JOIN "Template" AS template ON template."id" = source_page.template_id
  JOIN "PageWidget" AS page_widget ON page_widget."pageId" = source_page.page_id
  JOIN "WidgetDefinition" AS definition ON definition."id" = page_widget."widgetDefinitionId"
  JOIN "BlockDefinition" AS block
    ON block."key" = taskedin_block_identity(
      template."purpose",
      definition."key",
      page_widget."config"
    )
  WHERE NOT EXISTS (
    SELECT 1
    FROM structured_template_items AS structured
    WHERE structured.template_id = source_page.template_id
  )
),
all_sections AS (
  SELECT * FROM structured_sections
  UNION ALL
  SELECT * FROM fallback_sections
)
INSERT INTO "TemplateSection" (
  "id",
  "templateId",
  "blockDefinitionId",
  "contentAr",
  "contentEn",
  "config",
  "ordering",
  "status",
  "isRequired",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  section.template_id,
  section.block_definition_id,
  section.content_ar,
  section.content_en,
  section.config,
  section.ordering,
  section.status,
  section.is_required,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM all_sections AS section
ON CONFLICT ("templateId", "ordering") DO NOTHING;

UPDATE "PageWidget" AS page_widget
SET
  "blockDefinitionId" = block."id",
  "sourceTemplateId" = page."sourceTemplateId"
FROM "Page" AS page,
  "WidgetDefinition" AS definition,
  "BlockDefinition" AS block
WHERE page."id" = page_widget."pageId"
  AND definition."id" = page_widget."widgetDefinitionId"
  AND block."key" = taskedin_block_identity(
    page."purpose",
    definition."key",
    page_widget."config"
  );

UPDATE "PageWidget" AS page_widget
SET "sourceTemplateSectionId" = template_section."id"
FROM "Page" AS page,
  "TemplateSection" AS template_section
WHERE page."id" = page_widget."pageId"
  AND template_section."templateId" = page."sourceTemplateId"
  AND template_section."ordering" = page_widget."ordering"
  AND template_section."blockDefinitionId" = page_widget."blockDefinitionId";

UPDATE "Page" AS page
SET "compositionMode" = CASE
  WHEN ARRAY(
    SELECT block."key"
    FROM "PageWidget" AS page_widget
    JOIN "BlockDefinition" AS block ON block."id" = page_widget."blockDefinitionId"
    WHERE page_widget."pageId" = page."id"
    ORDER BY page_widget."ordering", page_widget."id"
  ) = ARRAY(
    SELECT block."key"
    FROM "TemplateSection" AS template_section
    JOIN "BlockDefinition" AS block ON block."id" = template_section."blockDefinitionId"
    WHERE template_section."templateId" = page."sourceTemplateId"
    ORDER BY template_section."ordering", template_section."id"
  ) THEN 'TEMPLATE'::"PageCompositionMode"
  ELSE 'CUSTOM'::"PageCompositionMode"
END;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT role_permission."roleId", new_permission."id", CURRENT_TIMESTAMP
FROM "RolePermission" AS role_permission
JOIN "Permission" AS old_permission ON old_permission."id" = role_permission."permissionId"
JOIN "Permission" AS new_permission ON new_permission."key" = CASE old_permission."key"
  WHEN 'widgets.read' THEN 'blocks.read'
  WHEN 'widgets.write' THEN 'blocks.write'
END
WHERE old_permission."key" IN ('widgets.read', 'widgets.write')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "PageWidget"
    WHERE "blockDefinitionId" IS NULL
  ) THEN
    RAISE EXCEPTION 'Page composition backfill left PageWidget rows without BlockDefinition links.';
  END IF;
END
$$;

DROP FUNCTION taskedin_block_identity("PagePurpose", TEXT, JSONB);
DROP FUNCTION taskedin_presentation_preset(JSONB);
