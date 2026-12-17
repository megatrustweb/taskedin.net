ALTER TABLE "BrandingSettings" ADD COLUMN "themeConfig" JSONB;

ALTER TABLE "BrandingSettings" ADD COLUMN "headerConfig" JSONB;

ALTER TABLE "NavigationItem" ADD COLUMN "metadata" JSONB;
