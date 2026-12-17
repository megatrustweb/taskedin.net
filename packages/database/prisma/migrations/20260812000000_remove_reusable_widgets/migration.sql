ALTER TABLE "PageWidget" DROP CONSTRAINT IF EXISTS "PageWidget_reusableWidgetId_fkey";

ALTER TABLE "PageWidget" DROP COLUMN "reusableWidgetId";

ALTER TABLE "WidgetDefinition" DROP COLUMN "isReusableAllowed";

DROP TABLE "ReusableWidget";
