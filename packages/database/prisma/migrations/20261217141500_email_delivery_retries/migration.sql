ALTER TABLE "SystemEmailLog"
  ADD COLUMN "recipientStaffId" TEXT,
  ADD COLUMN "attempt" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "retriedAt" TIMESTAMP(3),
  ADD COLUMN "retryOf" TEXT;

CREATE UNIQUE INDEX "SystemEmailLog_retryOf_key" ON "SystemEmailLog"("retryOf");
