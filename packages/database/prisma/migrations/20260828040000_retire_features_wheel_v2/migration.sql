-- Retire the code-owned Features Wheel V2 Block while preserving every remaining
-- Template and Page section in its relative order.

CREATE TEMP TABLE taskedin_retired_features_wheel_v2_templates ON COMMIT DROP AS
SELECT DISTINCT section."templateId" AS id
FROM "TemplateSection" AS section
JOIN "BlockDefinition" AS block
  ON block."id" = section."blockDefinitionId"
WHERE block."key" = 'home.cards_grid.featuresWheelV2';

CREATE TEMP TABLE taskedin_retired_features_wheel_v2_pages ON COMMIT DROP AS
SELECT DISTINCT section."pageId" AS id
FROM "PageWidget" AS section
JOIN "BlockDefinition" AS block
  ON block."id" = section."blockDefinitionId"
WHERE block."key" = 'home.cards_grid.featuresWheelV2';

DELETE FROM "PageWidget" AS section
USING "BlockDefinition" AS block
WHERE section."blockDefinitionId" = block."id"
  AND block."key" = 'home.cards_grid.featuresWheelV2';

DELETE FROM "TemplateSection" AS section
USING "BlockDefinition" AS block
WHERE section."blockDefinitionId" = block."id"
  AND block."key" = 'home.cards_grid.featuresWheelV2';

WITH ranked_sections AS (
  SELECT
    section."id",
    row_number() OVER (
      PARTITION BY section."templateId"
      ORDER BY section."ordering", section."id"
    ) - 1 AS next_ordering
  FROM "TemplateSection" AS section
  WHERE section."templateId" IN (
    SELECT affected."id"
    FROM taskedin_retired_features_wheel_v2_templates AS affected
  )
)
UPDATE "TemplateSection" AS section
SET "ordering" = -ranked.next_ordering - 1
FROM ranked_sections AS ranked
WHERE section."id" = ranked."id";

UPDATE "TemplateSection" AS section
SET "ordering" = -section."ordering" - 1
WHERE section."templateId" IN (
  SELECT affected."id"
  FROM taskedin_retired_features_wheel_v2_templates AS affected
);

WITH ranked_sections AS (
  SELECT
    section."id",
    row_number() OVER (
      PARTITION BY section."pageId"
      ORDER BY section."ordering", section."id"
    ) - 1 AS next_ordering
  FROM "PageWidget" AS section
  WHERE section."pageId" IN (
    SELECT affected."id"
    FROM taskedin_retired_features_wheel_v2_pages AS affected
  )
)
UPDATE "PageWidget" AS section
SET "ordering" = ranked.next_ordering
FROM ranked_sections AS ranked
WHERE section."id" = ranked."id";

UPDATE "Template"
SET
  "revision" = "revision" + 1,
  "version" = "version" + 1,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" IN (
  SELECT affected."id"
  FROM taskedin_retired_features_wheel_v2_templates AS affected
);

UPDATE "Page"
SET
  "version" = "version" + 1,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" IN (
  SELECT affected."id"
  FROM taskedin_retired_features_wheel_v2_pages AS affected
);

UPDATE "Page" AS page
SET
  "sourceTemplateRevision" = template."revision",
  "updatedAt" = CURRENT_TIMESTAMP
FROM "Template" AS template
WHERE page."sourceTemplateId" = template."id"
  AND page."compositionMode" = 'TEMPLATE'
  AND template."id" IN (
    SELECT affected."id"
    FROM taskedin_retired_features_wheel_v2_templates AS affected
  );

DELETE FROM "BlockDefinition"
WHERE "key" = 'home.cards_grid.featuresWheelV2';
