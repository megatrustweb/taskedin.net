import { randomBytes, createHash } from "node:crypto";
import { BadRequestException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import argon2 from "argon2";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { SystemMailer } from "./system-mailer.js";

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
const rejected = () => new UnauthorizedException("Invalid reset token.");
@Injectable()
export class StaffInvitations {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(SystemMailer) private readonly mail: SystemMailer
  ) {}
  available() {
    return this.mail.available();
  }
  async send(staff: { id: string; version: number; email: string }, actorId?: string) {
    if (!(await this.available())) throw new BadRequestException("Mail is disabled.");
    const token = "setup_" + randomBytes(32).toString("hex");
    const tokenDigest = digest(token);
    const data = {
      tokenDigest,
      expiresAt: new Date(Date.now() + 60 * 60000),
      staffVersion: staff.version
    };
    await this.db.$transaction(async (tx) => {
      await tx.staffInvitation.upsert({
        where: { staffId: staff.id },
        create: { staffId: staff.id, ...data },
        update: data
      });
      await this.audit.write(
        { actorId, entityType: "StaffUser", entityId: staff.id, action: "staff.invite" },
        tx
      );
    });
    try {
      await this.mail.account("INVITE", { to: staff.email, token, ttlMinutes: 60 });
    } catch (error) {
      await this.db.staffInvitation.deleteMany({ where: { tokenDigest } });
      throw error;
    }
  }
  async accept(token: string, password: string) {
    if (!/^setup_[\da-f]{64}$/.test(token)) throw rejected();
    const tokenDigest = digest(token);
    const invite = await this.db.staffInvitation.findUnique({ where: { tokenDigest } });
    if (!invite || invite.expiresAt <= new Date()) throw rejected();
    const passwordHash = await argon2.hash(password);
    await this.db.$transaction(async (tx) => {
      const used = await tx.staffInvitation.deleteMany({
        where: { tokenDigest, expiresAt: { gt: new Date() } }
      });
      if (!used.count) throw rejected();
      const activated = await tx.staffUser.updateMany({
        where: {
          id: invite.staffId,
          version: invite.staffVersion,
          passwordHash: null,
          status: "DISABLED"
        },
        data: {
          passwordHash,
          status: "ACTIVE",
          version: { increment: 1 },
          sessionVersion: { increment: 1 }
        }
      });
      if (!activated.count) throw rejected();
      await this.audit.write(
        {
          actorId: invite.staffId,
          entityId: invite.staffId,
          entityType: "StaffUser",
          action: "staff.invitation.accepted"
        },
        tx
      );
    });
    return { message: "Password reset completed." };
  }
}
