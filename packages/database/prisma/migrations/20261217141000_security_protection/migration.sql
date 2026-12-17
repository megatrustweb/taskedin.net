ALTER TABLE "SystemSecurityPolicy"
  ADD COLUMN "requiredMfaRoleIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "captchaRequired" BOOLEAN NOT NULL DEFAULT false;
