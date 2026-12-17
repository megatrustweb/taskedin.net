-- Preserve each template's current visual composition before removing the
-- redundant Page Type layer. The oldest page using a template is the stable
-- source for the initial preset; editors can maintain the preset afterward.
WITH source_pages AS (
  SELECT DISTINCT ON (page."templateId") page."id", page."templateId"
  FROM "Page" AS page
  ORDER BY page."templateId", page."createdAt", page."id"
),
presets AS (
  SELECT source_page."templateId", COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'widgetKey', definition."key",
        'contentAr', page_widget."contentAr",
        'contentEn', page_widget."contentEn",
        'config', page_widget."config",
        'status', page_widget."status"::text
      )
      ORDER BY page_widget."ordering", page_widget."id"
    ) FILTER (WHERE page_widget."id" IS NOT NULL),
    '[]'::jsonb
  ) AS widgets
  FROM source_pages AS source_page
  LEFT JOIN "PageWidget" AS page_widget ON page_widget."pageId" = source_page."id"
  LEFT JOIN "WidgetDefinition" AS definition
    ON definition."id" = page_widget."widgetDefinitionId"
  GROUP BY source_page."templateId"
)
UPDATE "Template" AS template
SET "defaultWidgets" = presets.widgets
FROM presets
WHERE presets."templateId" = template."id";

ALTER TABLE "Template" DROP CONSTRAINT IF EXISTS "Template_pageTypeId_fkey";
ALTER TABLE "Page" DROP CONSTRAINT IF EXISTS "Page_pageTypeId_fkey";

DROP INDEX IF EXISTS "Template_pageTypeId_idx";
DROP INDEX IF EXISTS "Page_pageTypeId_idx";

ALTER TABLE "Template" DROP COLUMN IF EXISTS "pageTypeId";
ALTER TABLE "Page" DROP COLUMN IF EXISTS "pageTypeId";
ALTER TABLE "WidgetDefinition" DROP COLUMN IF EXISTS "allowedPageTypes";

DROP TABLE IF EXISTS "PageType";
DROP TYPE IF EXISTS "PageTypeKey";

INSERT INTO "Template" (
  "id",
  "key",
  "nameAr",
  "nameEn",
  "layoutConfig",
  "allowedWidgets",
  "requiredWidgets",
  "defaultWidgets",
  "isSystem",
  "status",
  "createdAt",
  "updatedAt"
)
VALUES (
  gen_random_uuid(),
  'blank_page_template',
  'صفحة فارغة',
  'Blank Page',
  '{"editor":"visual","version":1}'::jsonb,
  '[]'::jsonb,
  '[]'::jsonb,
  '[]'::jsonb,
  true,
  'ACTIVE',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;
