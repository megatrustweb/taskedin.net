CREATE TABLE "EditorialDraft" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "pageId" TEXT REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "templateId" TEXT REFERENCES "Template"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "payload" JSONB NOT NULL,
  "ownerVersion" INTEGER NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updatedById" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EditorialDraft_owner_check" CHECK (num_nonnulls("pageId", "templateId") = 1)
);
CREATE UNIQUE INDEX "EditorialDraft_pageId_key" ON "EditorialDraft"("pageId");
CREATE UNIQUE INDEX "EditorialDraft_templateId_key" ON "EditorialDraft"("templateId");
