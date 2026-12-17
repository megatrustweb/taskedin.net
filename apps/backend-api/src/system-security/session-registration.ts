import { UnauthorizedException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import { createHash } from "node:crypto";
import { requiredRoles } from "./role-enrollment.js";

export const sessionDigest = (id: string) => createHash("sha256").update(id).digest("hex");

// Serialize enrollment with sign-in so an in-flight password-only attempt cannot
// create a usable session just after enrollment invalidated the previous ones.
export function lockStaff(tx: Prisma.TransactionClient, staffId: string) {
  return tx.$queryRaw(Prisma.sql`SELECT "id" FROM "StaffUser" WHERE "id" = ${staffId} FOR UPDATE`);
}

type Registration = {
  staffId: string;
  sessionVersion: number;
  tokenDigest: string;
  persistent: boolean;
  expiresAt: Date;
};
type Verification = { factorChecked?: boolean; rotatedFrom?: string };
export async function registerSession(
  db: PrismaService,
  data: Registration,
  verification: Verification = {}
) {
  await db.$transaction(async (tx) => {
    await lockStaff(tx, data.staffId);
    const staff = await tx.staffUser.findUnique({
      where: { id: data.staffId },
      select: {
        status: true,
        roleId: true,
        sessionVersion: true,
        mfa: { select: { enabledAt: true } }
      }
    });
    if (staff?.status !== "ACTIVE" || staff.sessionVersion !== data.sessionVersion)
      throw new UnauthorizedException("Authentication required.");
    if (!staff.mfa?.enabledAt && (await requiredRoles(tx)).includes(staff.roleId))
      throw new UnauthorizedException("Authentication required.");
    if (verification.rotatedFrom) {
      const previous = await tx.staffSession.findFirst({
        where: {
          tokenDigest: sessionDigest(verification.rotatedFrom),
          staffId: data.staffId,
          revokedAt: null,
          expiresAt: { gt: new Date() }
        },
        select: { id: true }
      });
      if (!previous) throw new UnauthorizedException("Authentication required.");
    } else if (staff.mfa?.enabledAt && !verification.factorChecked) {
      throw new UnauthorizedException("Authentication required.");
    }
    const session = await tx.staffSession.upsert({
      where: { tokenDigest: data.tokenDigest },
      create: data,
      update: {}
    });
    if (
      session.revokedAt ||
      session.staffId !== data.staffId ||
      session.sessionVersion !== data.sessionVersion
    )
      throw new UnauthorizedException("Authentication required.");
  });
}
