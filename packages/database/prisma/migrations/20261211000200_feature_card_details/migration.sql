ALTER TABLE "Feature"
  ADD COLUMN "nameAr" TEXT,
  ADD COLUMN "nameEn" TEXT,
  ADD COLUMN "imageMediaId" TEXT,
  ADD COLUMN "iconMediaId" TEXT;

CREATE INDEX "Feature_imageMediaId_idx" ON "Feature"("imageMediaId");
CREATE INDEX "Feature_iconMediaId_idx" ON "Feature"("iconMediaId");

ALTER TABLE "Feature"
  ADD CONSTRAINT "Feature_imageMediaId_fkey" FOREIGN KEY ("imageMediaId") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "Feature_iconMediaId_fkey" FOREIGN KEY ("iconMediaId") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
