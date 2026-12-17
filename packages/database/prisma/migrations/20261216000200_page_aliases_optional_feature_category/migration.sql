BEGIN;
-- Explicitly unassign in the reviewed deletion workflow. Keep the restrictive FK.
ALTER TABLE "Feature" ALTER COLUMN "categoryId" DROP NOT NULL;

-- Existing redirects are independent. Only aliases created for a page share its lifetime.
ALTER TABLE "PublicRedirect" ADD COLUMN "aliasPageId" TEXT;
CREATE INDEX "PublicRedirect_aliasPageId_idx" ON "PublicRedirect"("aliasPageId");
ALTER TABLE "PublicRedirect" ADD CONSTRAINT "PublicRedirect_aliasPageId_fkey"
  FOREIGN KEY ("aliasPageId") REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
