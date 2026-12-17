-- Contract the compatibility columns only after every legacy composition has a normalized target.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "PageWidget" WHERE "blockDefinitionId" IS NULL) THEN
    RAISE EXCEPTION 'Cannot contract Page compositions: PageWidget rows lack BlockDefinition links.';
  END IF;

  IF EXISTS (SELECT 1 FROM "Page" WHERE "sourceTemplateId" IS NULL) THEN
    RAISE EXCEPTION 'Cannot contract Page compositions: Pages lack source Template lineage.';
  END IF;

  IF EXISTS (SELECT 1 FROM "Template" WHERE "purpose" IS NULL) THEN
    RAISE EXCEPTION 'Cannot contract Page compositions: Templates lack Page purpose.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "Template" AS template
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(template."defaultWidgets") = 'array' THEN template."defaultWidgets"
        ELSE '[]'::JSONB
      END
    ) AS legacy(item)
    WHERE NOT EXISTS (
      SELECT 1
      FROM "TemplateSection" AS section
      JOIN "BlockDefinition" AS block ON block."id" = section."blockDefinitionId"
      JOIN "WidgetDefinition" AS renderer ON renderer."id" = block."widgetDefinitionId"
      WHERE section."templateId" = template."id"
        AND renderer."key" = CASE
          WHEN jsonb_typeof(legacy.item) = 'object' THEN legacy.item ->> 'widgetKey'
          WHEN jsonb_typeof(legacy.item) = 'string' THEN legacy.item #>> '{}'
          ELSE NULL
        END
    )
  ) THEN
    RAISE EXCEPTION 'Cannot contract Page compositions: a legacy Template default lacks a matching TemplateSection.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "RolePermission" AS old_assignment
    JOIN "Permission" AS old_permission
      ON old_permission."id" = old_assignment."permissionId"
    WHERE old_permission."key" IN ('widgets.read', 'widgets.write')
      AND NOT EXISTS (
        SELECT 1
        FROM "RolePermission" AS new_assignment
        JOIN "Permission" AS new_permission
          ON new_permission."id" = new_assignment."permissionId"
        WHERE new_assignment."roleId" = old_assignment."roleId"
          AND new_permission."key" = CASE old_permission."key"
            WHEN 'widgets.read' THEN 'blocks.read'
            WHEN 'widgets.write' THEN 'blocks.write'
          END
      )
  ) THEN
    RAISE EXCEPTION 'Cannot retire Widget permissions before every role has the corresponding Block permission.';
  END IF;
END
$$;

ALTER TABLE "PageWidget" ALTER COLUMN "blockDefinitionId" SET NOT NULL;
ALTER TABLE "Page" ALTER COLUMN "sourceTemplateId" SET NOT NULL;
ALTER TABLE "Template" ALTER COLUMN "purpose" SET NOT NULL;

DROP INDEX IF EXISTS "Page_templateId_idx";
ALTER TABLE "Page" DROP CONSTRAINT IF EXISTS "Page_templateId_fkey";
ALTER TABLE "Page" DROP COLUMN "templateId";

ALTER TABLE "Template"
  DROP COLUMN "layoutConfig",
  DROP COLUMN "allowedWidgets",
  DROP COLUMN "requiredWidgets",
  DROP COLUMN "defaultWidgets";

DELETE FROM "RolePermission"
WHERE "permissionId" IN (
  SELECT "id" FROM "Permission" WHERE "key" IN ('widgets.read', 'widgets.write')
);

DELETE FROM "Permission" WHERE "key" IN ('widgets.read', 'widgets.write');
