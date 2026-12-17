-- Widget definitions are structural library entries and can be instantiated on every page.
-- Templates still own their required and default composition, but no longer restrict additions.
UPDATE "Template"
SET "allowedWidgets" = '[]'::jsonb;
