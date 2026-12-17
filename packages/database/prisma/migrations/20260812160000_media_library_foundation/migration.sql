-- Media library folders and richer bilingual attachment metadata.
CREATE TABLE "MediaFolder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaFolder_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "MediaFile"
ADD COLUMN "folderId" TEXT,
ADD COLUMN "titleAr" TEXT,
ADD COLUMN "titleEn" TEXT,
ADD COLUMN "captionAr" TEXT,
ADD COLUMN "captionEn" TEXT,
ADD COLUMN "descriptionAr" TEXT,
ADD COLUMN "descriptionEn" TEXT;

CREATE UNIQUE INDEX "MediaFolder_parentId_name_key" ON "MediaFolder"("parentId", "name");
CREATE INDEX "MediaFolder_parentId_idx" ON "MediaFolder"("parentId");
CREATE INDEX "MediaFile_folderId_idx" ON "MediaFile"("folderId");

ALTER TABLE "MediaFolder"
ADD CONSTRAINT "MediaFolder_parentId_fkey"
FOREIGN KEY ("parentId") REFERENCES "MediaFolder"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "MediaFile"
ADD CONSTRAINT "MediaFile_folderId_fkey"
FOREIGN KEY ("folderId") REFERENCES "MediaFolder"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
