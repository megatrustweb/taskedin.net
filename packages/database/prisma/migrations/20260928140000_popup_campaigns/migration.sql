-- CreateEnum
CREATE TYPE "PopupCampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PopupTargetMode" AS ENUM ('ALL_PAGES', 'SELECTED_PAGES');

-- CreateTable
CREATE TABLE "PopupCampaign" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "status" "PopupCampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "targetMode" "PopupTargetMode" NOT NULL DEFAULT 'ALL_PAGES',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "delayMs" INTEGER NOT NULL DEFAULT 3000,
    "contentAr" JSONB NOT NULL,
    "contentEn" JSONB NOT NULL,
    "config" JSONB NOT NULL,
    "sharedMediaId" TEXT,
    "mediaIdAr" TEXT,
    "mediaIdEn" TEXT,
    "publicRevision" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,
    "activatedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PopupCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PopupCampaignTargetPage" (
    "popupCampaignId" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PopupCampaignTargetPage_pkey" PRIMARY KEY ("popupCampaignId", "pageId")
);

-- CreateIndex
CREATE INDEX "PopupCampaign_status_priority_updatedAt_idx" ON "PopupCampaign"("status", "priority", "updatedAt");

-- CreateIndex
CREATE INDEX "PopupCampaign_targetMode_idx" ON "PopupCampaign"("targetMode");

-- CreateIndex
CREATE INDEX "PopupCampaign_sharedMediaId_idx" ON "PopupCampaign"("sharedMediaId");

-- CreateIndex
CREATE INDEX "PopupCampaign_mediaIdAr_idx" ON "PopupCampaign"("mediaIdAr");

-- CreateIndex
CREATE INDEX "PopupCampaign_mediaIdEn_idx" ON "PopupCampaign"("mediaIdEn");

-- CreateIndex
CREATE INDEX "PopupCampaign_updatedAt_idx" ON "PopupCampaign"("updatedAt");

-- CreateIndex
CREATE INDEX "PopupCampaignTargetPage_pageId_idx" ON "PopupCampaignTargetPage"("pageId");

-- AddForeignKey
ALTER TABLE "PopupCampaign" ADD CONSTRAINT "PopupCampaign_sharedMediaId_fkey" FOREIGN KEY ("sharedMediaId") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupCampaign" ADD CONSTRAINT "PopupCampaign_mediaIdAr_fkey" FOREIGN KEY ("mediaIdAr") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupCampaign" ADD CONSTRAINT "PopupCampaign_mediaIdEn_fkey" FOREIGN KEY ("mediaIdEn") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupCampaign" ADD CONSTRAINT "PopupCampaign_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupCampaign" ADD CONSTRAINT "PopupCampaign_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupCampaignTargetPage" ADD CONSTRAINT "PopupCampaignTargetPage_popupCampaignId_fkey" FOREIGN KEY ("popupCampaignId") REFERENCES "PopupCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupCampaignTargetPage" ADD CONSTRAINT "PopupCampaignTargetPage_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE;
