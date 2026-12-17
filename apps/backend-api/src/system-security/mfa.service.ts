import { randomBytes } from "node:crypto";
import { lockStaff, sessionDigest } from "./session-registration.js";
import { requiredRoles, roleRequired, lockRolePolicy } from "./role-enrollment.js";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import argon2 from "argon2";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { base32, matchCounter, recoveryHash, seal, unseal } from "./totp.js";

export type Proof = { password: string; code?: string };
export const invalidProof = () =>
  new ForbiddenException({ code: "VERIFICATION_FAILED", message: "Verification failed." });

@Injectable()
export class MfaService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}
  private secret() {
    return (
      this.config.get<string>("MFA_ENCRYPTION_KEY") ||
      this.config.getOrThrow<string>("PASSWORD_RESET_TOKEN_SECRET")
    );
  }

  async state(staffId: string) {
    const data = await this.db.staffMfa.findUnique({
      where: { staffId },
      select: { enabledAt: true, recovery: true }
    });
    const roles = await requiredRoles(this.db);
    const required =
      roles.length > 0 &&
      !!(await this.db.staffUser.count({ where: { id: staffId, roleId: { in: roles } } }));
    return { enabled: !!data?.enabledAt, remaining: data?.recovery.length ?? 0, required };
  }
  async verify(staffId: string, code?: string) {
    const row = await this.db.staffMfa.findUnique({ where: { staffId } });
    if (!row?.enabledAt) return "off";
    if (!code) return "required";
    const secret = this.secret();
    const recovery = recoveryHash(secret, staffId, code);
    const useBackup = row.recovery.includes(recovery);
    const counter = useBackup
      ? null
      : matchCounter(unseal(row.encryptedSeed, secret, staffId), code, row.lastCounter);
    if (!useBackup && counter === null) return "invalid";
    const claimed = await this.db.staffMfa.updateMany({
      where: { staffId, version: row.version, enabledAt: { not: null } },
      data: {
        version: { increment: 1 },
        ...(useBackup
          ? { recovery: row.recovery.filter((value) => value !== recovery) }
          : { lastCounter: counter! })
      }
    });
    if (!claimed.count) return "invalid";
    if (useBackup)
      await this.audit.write({
        actorId: staffId,
        entityId: staffId,
        entityType: "StaffUser",
        action: "auth.mfa.recovery"
      });
    return "ok";
  }
  async stepUp(staffId: string, input: Proof) {
    const staff = await this.db.staffUser.findUnique({
      where: { id: staffId },
      select: { email: true, passwordHash: true, status: true }
    });
    if (
      !staff?.passwordHash ||
      staff.status !== "ACTIVE" ||
      !(await argon2.verify(staff.passwordHash, input.password))
    )
      throw invalidProof();
    const mfa = await this.verify(staffId, input.code);
    if (mfa === "required" || mfa === "invalid") throw invalidProof();
    return { email: staff.email, enabled: mfa === "ok" };
  }
  async begin(staffId: string, input: Proof, current: string) {
    const { email, enabled } = await this.stepUp(staffId, input);
    if (enabled) throw new ConflictException();
    const seed = randomBytes(20);
    const secret = base32(seed);
    const encryptedSeed = seal(seed, this.secret(), staffId + ":" + sessionDigest(current));
    const pendingUntil = new Date(Date.now() + 600000);
    await this.db.$transaction(async (tx) => {
      await tx.staffMfa.deleteMany({ where: { staffId, enabledAt: null } });
      await tx.staffMfa.create({ data: { staffId, encryptedSeed, pendingUntil, recovery: [] } });
      await this.audit.write(
        { actorId: staffId, action: "auth.mfa.begin", entityType: "StaffUser", entityId: staffId },
        tx
      );
    });
    return {
      secret,
      uri:
        "otpauth://totp/Taskedin:" +
        encodeURIComponent(email) +
        "?secret=" +
        secret +
        "&issuer=Taskedin&algorithm=SHA1&digits=6&period=30",
      pendingUntil
    };
  }
  async finish(staffId: string, code: string, current: string) {
    const row = await this.db.staffMfa.findUnique({ where: { staffId } });
    if (!row || row.enabledAt || row.pendingUntil <= new Date())
      throw new BadRequestException("Start enrollment again.");
    const secret = this.secret();
    let seed: Buffer;
    try {
      seed = unseal(row.encryptedSeed, secret, staffId + ":" + sessionDigest(current));
    } catch {
      throw invalidProof();
    }
    const counter = matchCounter(seed, code, -1);
    if (counter === null) throw invalidProof();
    const codes = Array.from({ length: 10 }, () => randomBytes(10).toString("hex"));
    await this.db.$transaction(async (tx) => {
      await lockStaff(tx, staffId);
      const result = await tx.staffMfa.updateMany({
        where: {
          staffId,
          enabledAt: null,
          encryptedSeed: row.encryptedSeed,
          pendingUntil: { gt: new Date() }
        },
        data: {
          enabledAt: new Date(),
          encryptedSeed: seal(seed, secret, staffId),
          lastCounter: counter,
          recovery: codes.map((c) => recoveryHash(secret, staffId, c)),
          version: { increment: 1 }
        }
      });
      if (!result.count) throw new ConflictException();
      await tx.staffSession.updateMany({
        where: { staffId, tokenDigest: { not: sessionDigest(current) }, revokedAt: null },
        data: { revokedAt: new Date() }
      });
      await this.audit.write(
        {
          actorId: staffId,
          action: "auth.mfa.enabled",
          entityType: "StaffUser",
          entityId: staffId
        },
        tx
      );
    });
    return { codes };
  }
  async disable(staffId: string, input: Proof, current: string) {
    if (!(await this.stepUp(staffId, input)).enabled) throw invalidProof();
    await this.db.$transaction(async (tx) => {
      const roles = await lockRolePolicy(tx);
      await lockStaff(tx, staffId);
      if (
        roles.length &&
        (await tx.staffUser.count({ where: { id: staffId, roleId: { in: roles } } }))
      )
        throw roleRequired();
      const removed = await tx.staffMfa.deleteMany({
        where: { staffId, enabledAt: { not: null } }
      });
      if (!removed.count) throw new ConflictException();
      await tx.staffSession.updateMany({
        where: { staffId, tokenDigest: { not: sessionDigest(current) }, revokedAt: null },
        data: { revokedAt: new Date() }
      });
      await this.audit.write(
        {
          actorId: staffId,
          action: "auth.mfa.disabled",
          entityType: "StaffUser",
          entityId: staffId
        },
        tx
      );
    });
    return { enabled: false };
  }
}
