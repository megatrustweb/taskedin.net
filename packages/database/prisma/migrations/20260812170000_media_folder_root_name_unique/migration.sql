-- PostgreSQL treats NULL parent IDs as distinct in a composite unique index.
-- This partial index also prevents duplicate names among root media folders.
CREATE UNIQUE INDEX "MediaFolder_root_name_key"
ON "MediaFolder"("name")
WHERE "parentId" IS NULL;
