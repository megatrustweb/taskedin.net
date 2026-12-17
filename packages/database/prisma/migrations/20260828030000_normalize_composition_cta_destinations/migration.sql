-- Existing Home snapshots can carry both a managed External Link key and an older path.
-- Preserve the managed destination precedence used by the Admin editor and remove only
-- conflicting destination keys. A lone legacy path remains untouched for manual migration.
CREATE FUNCTION pg_temp.normalize_composition_cta_destination(input JSONB)
RETURNS JSONB
LANGUAGE SQL
IMMUTABLE
STRICT
AS $$
  WITH primary_normalized AS (
    SELECT CASE
      WHEN NULLIF(input ->> 'primaryCtaExternalLinkKey', '') IS NOT NULL
        THEN input - 'primaryCtaPageId' - 'primaryCtaLink' - 'link' - 'url'
      WHEN NULLIF(input ->> 'primaryCtaPageId', '') IS NOT NULL
        THEN input - 'primaryCtaLink' - 'link' - 'url'
      WHEN NULLIF(input ->> 'primaryCtaLink', '') IS NOT NULL
        THEN input - 'link' - 'url'
      ELSE input
    END AS value
  )
  SELECT CASE
    WHEN NULLIF(value ->> 'secondaryCtaExternalLinkKey', '') IS NOT NULL
      THEN value - 'secondaryCtaPageId' - 'secondaryCtaLink'
    WHEN NULLIF(value ->> 'secondaryCtaPageId', '') IS NOT NULL
      THEN value - 'secondaryCtaLink'
    ELSE value
  END
  FROM primary_normalized;
$$;

UPDATE "BlockDefinition"
SET "defaultConfig" = pg_temp.normalize_composition_cta_destination("defaultConfig")
WHERE "defaultConfig" IS NOT NULL
  AND "defaultConfig" IS DISTINCT FROM pg_temp.normalize_composition_cta_destination("defaultConfig");

UPDATE "TemplateSection"
SET "config" = pg_temp.normalize_composition_cta_destination("config")
WHERE "config" IS NOT NULL
  AND "config" IS DISTINCT FROM pg_temp.normalize_composition_cta_destination("config");

UPDATE "PageWidget"
SET "config" = pg_temp.normalize_composition_cta_destination("config")
WHERE "config" IS NOT NULL
  AND "config" IS DISTINCT FROM pg_temp.normalize_composition_cta_destination("config");
