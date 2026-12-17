-- CreateTable
CREATE TABLE "PopupLeadSubmission" (
    "id" TEXT NOT NULL,
    "popupCampaignId" TEXT,
    "pageId" TEXT,
    "campaignNameAr" TEXT NOT NULL,
    "campaignNameEn" TEXT NOT NULL,
    "campaignPublicRevision" INTEGER NOT NULL,
    "pagePath" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'NEW',
    "idempotencyKey" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PopupLeadSubmission_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PopupLeadSubmission_campaignPublicRevision_positive" CHECK ("campaignPublicRevision" > 0),
    CONSTRAINT "PopupLeadSubmission_version_positive" CHECK ("version" > 0),
    CONSTRAINT "PopupLeadSubmission_firstName_length" CHECK (char_length(btrim("firstName")) BETWEEN 2 AND 80),
    CONSTRAINT "PopupLeadSubmission_lastName_length" CHECK (char_length(btrim("lastName")) BETWEEN 2 AND 80),
    CONSTRAINT "PopupLeadSubmission_phone_format" CHECK (char_length(btrim("phone")) BETWEEN 7 AND 30 AND "phone" ~ '^[0-9+(). -]{7,30}$'),
    CONSTRAINT "PopupLeadSubmission_email_length" CHECK (char_length(btrim("email")) <= 220),
    CONSTRAINT "PopupLeadSubmission_companyName_length" CHECK (char_length(btrim("companyName")) BETWEEN 2 AND 160),
    CONSTRAINT "PopupLeadSubmission_role_length" CHECK (char_length(btrim("role")) BETWEEN 2 AND 160)
);

-- CreateIndex
CREATE UNIQUE INDEX "PopupLeadSubmission_idempotencyKey_key" ON "PopupLeadSubmission"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PopupLeadSubmission_status_createdAt_idx" ON "PopupLeadSubmission"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PopupLeadSubmission_popupCampaignId_createdAt_idx" ON "PopupLeadSubmission"("popupCampaignId", "createdAt");

-- CreateIndex
CREATE INDEX "PopupLeadSubmission_pageId_idx" ON "PopupLeadSubmission"("pageId");

-- CreateIndex
CREATE INDEX "PopupLeadSubmission_email_idx" ON "PopupLeadSubmission"("email");

-- CreateIndex
CREATE INDEX "PopupLeadSubmission_lastName_firstName_idx" ON "PopupLeadSubmission"("lastName", "firstName");

-- CreateIndex
CREATE INDEX "PopupLeadSubmission_updatedAt_idx" ON "PopupLeadSubmission"("updatedAt");

-- AddForeignKey
ALTER TABLE "PopupLeadSubmission" ADD CONSTRAINT "PopupLeadSubmission_popupCampaignId_fkey" FOREIGN KEY ("popupCampaignId") REFERENCES "PopupCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PopupLeadSubmission" ADD CONSTRAINT "PopupLeadSubmission_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE SET NULL ON UPDATE CASCADE;
