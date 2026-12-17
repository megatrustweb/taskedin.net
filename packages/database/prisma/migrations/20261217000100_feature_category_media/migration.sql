BEGIN;
-- Category cards can use shared Media Library assets and a gallery fallback.
ALTER TABLE "FeatureCategory"
  ADD COLUMN "imageMediaId" TEXT,
  ADD COLUMN "iconMediaId" TEXT,
  ADD COLUMN "iconKey" TEXT NOT NULL DEFAULT 'layers';

CREATE INDEX "FeatureCategory_imageMediaId_idx" ON "FeatureCategory"("imageMediaId");
CREATE INDEX "FeatureCategory_iconMediaId_idx" ON "FeatureCategory"("iconMediaId");
ALTER TABLE "FeatureCategory"
  ADD CONSTRAINT "FeatureCategory_imageMediaId_fkey"
    FOREIGN KEY ("imageMediaId") REFERENCES "MediaFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "FeatureCategory_iconMediaId_fkey"
    FOREIGN KEY ("iconMediaId") REFERENCES "MediaFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;
