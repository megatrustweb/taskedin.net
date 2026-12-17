ALTER TABLE "SystemSecurityPolicy"
  ADD COLUMN "accountAttempts" INTEGER,
  ADD COLUMN "sourceAttempts" INTEGER,
  ADD COLUMN "minimumPasswordLength" INTEGER;
