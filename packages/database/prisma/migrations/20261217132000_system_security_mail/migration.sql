-- CreateTable
CREATE TABLE "SystemSecurityPolicy" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "sessionMinutes" INTEGER,
    "rememberDays" INTEGER,
    "allowRemember" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSecurityPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMfa" (
    "staffId" TEXT NOT NULL,
    "encryptedSeed" TEXT NOT NULL,
    "enabledAt" TIMESTAMP(3),
    "pendingUntil" TIMESTAMP(3) NOT NULL,
    "lastCounter" INTEGER NOT NULL DEFAULT -1,
    "recovery" TEXT[],
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "StaffMfa_pkey" PRIMARY KEY ("staffId")
);

-- CreateTable
CREATE TABLE "StaffInvitation" (
    "staffId" TEXT NOT NULL,
    "staffVersion" INTEGER NOT NULL,
    "tokenDigest" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffInvitation_pkey" PRIMARY KEY ("staffId")
);

-- CreateTable
CREATE TABLE "StaffSession" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "tokenDigest" TEXT NOT NULL,
    "sessionVersion" INTEGER NOT NULL,
    "persistent" BOOLEAN NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "StaffSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemEmailPolicy" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "senderName" TEXT,
    "replyTo" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemEmailPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemEmailTemplate" (
    "event" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "subjectEn" TEXT NOT NULL,
    "bodyAr" TEXT NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "language" TEXT NOT NULL,
    "recipients" TEXT[],
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemEmailTemplate_pkey" PRIMARY KEY ("event")
);

-- CreateTable
CREATE TABLE "SystemEmailLog" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemEmailLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StaffInvitation_tokenDigest_key" ON "StaffInvitation"("tokenDigest");

-- CreateIndex
CREATE UNIQUE INDEX "StaffSession_tokenDigest_key" ON "StaffSession"("tokenDigest");

-- CreateIndex
CREATE INDEX "StaffSession_staffId_sessionVersion_idx" ON "StaffSession"("staffId", "sessionVersion");

-- CreateIndex
CREATE INDEX "StaffSession_expiresAt_idx" ON "StaffSession"("expiresAt");

-- CreateIndex
CREATE INDEX "SystemEmailLog_createdAt_id_idx" ON "SystemEmailLog"("createdAt", "id");

-- CreateIndex
CREATE INDEX "SystemEmailLog_event_status_idx" ON "SystemEmailLog"("event", "status");

-- AddForeignKey
ALTER TABLE "StaffMfa" ADD CONSTRAINT "StaffMfa_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffInvitation" ADD CONSTRAINT "StaffInvitation_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffSession" ADD CONSTRAINT "StaffSession_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

