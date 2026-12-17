-- Storage keys and media IDs stay stable; only the local delivery prefix changes.
-- Deploy with the /uploads/ static route and keep the configured media volume intact.
UPDATE "MediaFile"
SET "publicUrl" = '/uploads/' || substr("publicUrl", length('/local-uploads/') + 1),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "storageProvider" = 'LOCAL_PLACEHOLDER'
  AND "publicUrl" LIKE '/local-uploads/%';
