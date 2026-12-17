import { ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import argon2 from "argon2";
import { AuditService } from "../audit/audit.service.js";
import { loadGrantActor } from "../common/authorization/grant-policy.js";
import { PrismaService } from "../database/prisma.service.js";
import { SecurityPolicy } from "../system-security/security-policy.js";
import { MfaService, type Proof } from "../system-security/mfa.service.js";
import { sessionDigest } from "../system-security/session-registration.js";
import { SystemMailer } from "../system-mail/system-mailer.js";
import { assertStaffVersion } from "./staff-policy.js";
import {
  lockSuperAdminScope,
  lockTargetStaff,
  staffNotFound,
  staffVersionConflict
} from "./staff-write-helpers.js";

type Request = Proof & { newPassword: string; expectedVersion: number };

@Injectable()
export class StaffPasswordService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(SecurityPolicy) private readonly policy: SecurityPolicy,
    @Inject(MfaService) private readonly mfa: MfaService,
    @Inject(SystemMailer) private readonly mail: SystemMailer
  ) {}

  async change(actorId: string, session: string, id: string, input: Request) {
    await this.policy.checkPassword(input.newPassword);
    const proof = await this.mfa.stepUp(actorId, input);
    if (input.newPassword === input.password)
      throw new ConflictException({
        code: "PASSWORD_REUSE_FORBIDDEN",
        message: "Do not reuse your current password."
      });
    const passwordHash = await argon2.hash(input.newPassword);
    await this.db.$transaction(async (tx) => {
      await lockSuperAdminScope(tx);
      await lockTargetStaff(tx, id);
      const actor = await loadGrantActor(tx, actorId);
      if (
        actor.roleKey !== "super_admin" ||
        !actor.permissionKeys.has("staff.read") ||
        !actor.permissionKeys.has("staff.write")
      )
        throw new ForbiddenException();

      // Recheck the session under lock after hashing and verification. A concurrent
      // password change, MFA activation or session revocation must invalidate this proof.
      const active = await tx.staffSession.findFirst({
        where: {
          staffId: actorId,
          tokenDigest: sessionDigest(session),
          revokedAt: null,
          expiresAt: { gt: new Date() }
        },
        select: {
          sessionVersion: true,
          staff: { select: { sessionVersion: true, mfa: { select: { enabledAt: true } } } }
        }
      });
      if (
        !active ||
        active.sessionVersion !== active.staff.sessionVersion ||
        Boolean(active.staff.mfa?.enabledAt) !== proof.enabled
      )
        throw new ForbiddenException();

      const target = await tx.staffUser.findUnique({
        where: { id },
        select: { status: true, version: true }
      });
      if (!target) throw staffNotFound();
      assertStaffVersion(id, input.expectedVersion, target.version);
      if (target.status === "ARCHIVED")
        throw new ConflictException({
          code: "STAFF_PASSWORD_UNAVAILABLE",
          message: "Restore this account first."
        });
      const changed = await tx.staffUser.updateMany({
        where: { id, version: input.expectedVersion, status: target.status },
        data: { passwordHash, version: { increment: 1 }, sessionVersion: { increment: 1 } }
      });
      if (changed.count !== 1) throw staffVersionConflict(id, input.expectedVersion);
      const now = new Date();
      await tx.staffSession.updateMany({
        where: { staffId: id, revokedAt: null },
        data: { revokedAt: now }
      });
      await tx.passwordResetToken.updateMany({
        where: { staffUserId: id, usedAt: null },
        data: { usedAt: now }
      });
      await tx.staffInvitation.deleteMany({ where: { staffId: id } });
      await tx.staffMfa.deleteMany({ where: { staffId: id, enabledAt: null } });
      await this.audit.write(
        {
          actorId,
          action: "staff.password_change",
          entityType: "StaffUser",
          entityId: id,
          metadata: { expectedVersion: input.expectedVersion, finalVersion: target.version + 1 }
        },
        tx
      );
    });
    this.mail.passwordChanged(id);
    return { id, version: input.expectedVersion + 1 };
  }
}
