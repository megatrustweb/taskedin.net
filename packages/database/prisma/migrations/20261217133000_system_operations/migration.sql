CREATE TABLE "SystemUploadPolicy" (
  "id" TEXT NOT NULL DEFAULT 'default' PRIMARY KEY,
  "version" INTEGER NOT NULL DEFAULT 1,
  "rules" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "SystemOperation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "service" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "severity" TEXT NOT NULL,
  "status" INTEGER NOT NULL,
  "elapsedMs" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "SystemOperation_createdAt_id_idx" ON "SystemOperation"("createdAt","id");
CREATE INDEX "SystemOperation_severity_createdAt_idx" ON "SystemOperation"("severity","createdAt");
