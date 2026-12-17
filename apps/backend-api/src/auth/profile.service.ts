import { ConflictException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import argon2 from "argon2";
import { AuditService } from "../audit/audit.service.js";
import { SecurityPolicy } from "../system-security/security-policy.js";
import { SystemMailer } from "../system-mail/system-mailer.js";
import { toAuthenticatedStaff } from "../common/authenticated-staff.js";
import { PrismaService } from "../database/prisma.service.js";
import type { ChangePasswordDto, UpdateProfileDto } from "./dto/auth.dto.js";

const authInclude = {
  role: { include: { permissions: { include: { permission: true } } } }
} satisfies Prisma.StaffUserInclude;

@Injectable()
export class ProfileService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(SecurityPolicy) private readonly security?: SecurityPolicy,
    @Inject(SystemMailer) private readonly systemMail?: SystemMailer
  ) {}

  async update(staffId: string, dto: UpdateProfileDto) {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.staffUser.findUnique({
        where: { id: staffId },
        include: authInclude
      });
      if (!current || current.status !== "ACTIVE")
        throw new UnauthorizedException("Authentication required.");
      if (current.version !== dto.expectedVersion)
        throw versionConflict(staffId, dto.expectedVersion);
      const result = await transaction.staffUser.updateMany({
        where: { id: staffId, version: dto.expectedVersion },
        data: { displayName: dto.displayName, version: { increment: 1 } }
      });
      if (result.count !== 1) throw versionConflict(staffId, dto.expectedVersion);
      await this.audit.write(
        {
          actorId: staffId,
          action: "profile.update",
          entityType: "StaffUser",
          entityId: staffId,
          metadata: {
            expectedVersion: dto.expectedVersion,
            finalVersion: dto.expectedVersion + 1,
            changedFields: ["displayName"]
          }
        },
        transaction
      );
      return toAuthenticatedStaff({
        ...current,
        displayName: dto.displayName,
        version: dto.expectedVersion + 1
      });
    });
  }

  async changePassword(staffId: string, dto: ChangePasswordDto) {
    await this.security?.checkPassword(dto.newPassword);
    const changed = await this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw(
        Prisma.sql`SELECT "id" FROM "StaffUser" WHERE "id" = ${staffId} FOR UPDATE`
      );
      const current = await transaction.staffUser.findUnique({
        where: { id: staffId },
        include: authInclude
      });
      if (
        !current?.passwordHash ||
        current.status !== "ACTIVE" ||
        !(await argon2.verify(current.passwordHash, dto.currentPassword))
      ) {
        throw new UnauthorizedException({
          code: "CURRENT_PASSWORD_INVALID",
          message: "Current password is incorrect."
        });
      }
      if (await argon2.verify(current.passwordHash, dto.newPassword)) {
        throw new ConflictException({
          code: "PASSWORD_REUSE_FORBIDDEN",
          message: "Choose a password different from the current password."
        });
      }
      const nextHash = await argon2.hash(dto.newPassword);
      const result = await transaction.staffUser.updateMany({
        where: { id: staffId, sessionVersion: current.sessionVersion },
        data: {
          passwordHash: nextHash,
          version: { increment: 1 },
          sessionVersion: { increment: 1 }
        }
      });
      if (result.count !== 1) {
        throw new UnauthorizedException("Authentication required.");
      }
      await transaction.passwordResetToken.updateMany({
        where: { staffUserId: staffId, usedAt: null },
        data: { usedAt: new Date() }
      });
      await this.audit.write(
        {
          actorId: staffId,
          action: "profile.password_change",
          entityType: "StaffUser",
          entityId: staffId,
          metadata: { finalVersion: current.version + 1 }
        },
        transaction
      );
      return {
        staff: toAuthenticatedStaff({ ...current, version: current.version + 1 }),
        sessionVersion: current.sessionVersion + 1
      };
    });
    this.systemMail?.passwordChanged(staffId);
    return changed;
  }
}

function versionConflict(id: string, expectedVersion: number) {
  return new ConflictException({
    code: "STAFF_VERSION_CONFLICT",
    message: "Your profile changed after it was opened. Refresh and try again.",
    entityId: id,
    expectedVersion
  });
}
