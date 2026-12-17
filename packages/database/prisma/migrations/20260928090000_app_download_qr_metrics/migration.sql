-- Persist privacy-safe aggregate scan counts for each page-owned mobile showcase Section.
CREATE TABLE "AppDownloadQrMetric" (
    "id" TEXT NOT NULL,
    "pageWidgetId" TEXT NOT NULL,
    "totalScans" INTEGER NOT NULL DEFAULT 0,
    "iosScans" INTEGER NOT NULL DEFAULT 0,
    "androidScans" INTEGER NOT NULL DEFAULT 0,
    "otherScans" INTEGER NOT NULL DEFAULT 0,
    "lastScannedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppDownloadQrMetric_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AppDownloadQrMetric_pageWidgetId_key" ON "AppDownloadQrMetric"("pageWidgetId");

ALTER TABLE "AppDownloadQrMetric"
  ADD CONSTRAINT "AppDownloadQrMetric_pageWidgetId_fkey"
  FOREIGN KEY ("pageWidgetId") REFERENCES "PageWidget"("id") ON DELETE CASCADE ON UPDATE CASCADE;
