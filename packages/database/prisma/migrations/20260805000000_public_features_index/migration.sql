-- CreateTable
CREATE TABLE "Feature" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "summaryAr" TEXT NOT NULL,
    "summaryEn" TEXT NOT NULL,
    "iconKey" TEXT NOT NULL,
    "showOnIndex" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Feature_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Feature_pageId_key" ON "Feature"("pageId");

-- CreateIndex
CREATE INDEX "Feature_categoryId_idx" ON "Feature"("categoryId");

-- CreateIndex
CREATE INDEX "Feature_showOnIndex_idx" ON "Feature"("showOnIndex");

-- AddForeignKey
ALTER TABLE "Feature" ADD CONSTRAINT "Feature_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Feature" ADD CONSTRAINT "Feature_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FeatureCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
