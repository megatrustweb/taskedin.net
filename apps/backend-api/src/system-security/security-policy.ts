import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { captchaSetting, captchaStatus } from "../public/captcha/captcha-policy.js";
import {
  PublicReadCacheService,
  PUBLIC_BOOTSTRAP_CACHE_KEY
} from "../common/cache/public-read-cache.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { structureConflict } from "../site-structure/structure-write.js";
import { enrollmentCoverage, lockRolePolicy, validateRolePolicy } from "./role-enrollment.js";
import { sessionDigest } from "./session-registration.js";

export type SecurityEdit = {
  requiredMfaRoleIds?: string[];
  captchaRequired?: boolean;
  version: number;
  sessionMinutes: number | null;
  rememberDays: number | null;
  allowRemember: boolean;
  accountAttempts?: number | null;
  sourceAttempts?: number | null;
  minimumPasswordLength?: number | null;
};

@Injectable()
export class SecurityPolicy {
  constructor(
    @Inject(PrismaService) readonly db: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PublicReadCacheService) private readonly publicCache: PublicReadCacheService
  ) {}
  async read() {
    return (
      (await this.db.systemSecurityPolicy.findUnique({
        where: { id: "default" },
        select: {
          captchaRequired: true,
          version: true,
          requiredMfaRoleIds: true,
          sessionMinutes: true,
          rememberDays: true,
          allowRemember: true,
          accountAttempts: true,
          sourceAttempts: true,
          minimumPasswordLength: true
        }
      })) ?? {
        version: 0,
        requiredMfaRoleIds: [] as string[],
        captchaRequired: false,
        sessionMinutes: null,
        rememberDays: null,
        allowRemember: true,
        accountAttempts: null,
        sourceAttempts: null,
        minimumPasswordLength: null
      }
    );
  }
  async checkPassword(value: string) {
    const minimum = (await this.read()).minimumPasswordLength ?? 12;
    if (Array.from(value).length < minimum)
      throw new BadRequestException({
        code: "PASSWORD_TOO_SHORT",
        minimum,
        message: "Password does not meet the current length requirement."
      });
  }
  async overview(actorId: string) {
    const cfg = this.config;
    const status = captchaStatus(cfg);
    const policy = await this.read();
    const captcha = status.captchaMandated || policy.captchaRequired === true;
    return {
      policy: { ...policy, captchaRequired: captcha },
      roles: await enrollmentCoverage(this.db),
      canRequireMfa: !!(await this.db.staffMfa.count({
        where: { staffId: actorId, enabledAt: { not: null } }
      })),
      defaultExpiry: cfg.get("JWT_EXPIRES_IN"),
      defaultRememberDays: cfg.get("AUTH_REMEMBER_ME_DAYS"),
      accountAttempts: cfg.get("AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT"),
      sourceAttempts: cfg.get("AUTH_LOGIN_SOURCE_LIMIT"),
      sourceWindow: cfg.get("AUTH_LOGIN_SOURCE_WINDOW_SECONDS"),
      accountWindow: cfg.get("AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS"),
      captcha,
      ...status,
      captchaProvider: cfg.get("CAPTCHA_PROVIDER"),
      secureCookies: cfg.get("NODE_ENV") === "production",
      protectedStaff: await this.db.staffMfa.count({
        where: { enabledAt: { not: null }, staff: { status: "ACTIVE" } }
      }),
      staff: await this.db.staffUser.count({ where: { status: "ACTIVE" } })
    };
  }
  async save(actorId: string, edit: SecurityEdit, verified: boolean) {
    const { sessionMinutes, rememberDays, allowRemember, version } = edit;
    const fields = {
      captchaRequired: captchaSetting(this.config, edit.captchaRequired),
      sessionMinutes,
      rememberDays,
      allowRemember,
      accountAttempts: edit.accountAttempts,
      sourceAttempts: edit.sourceAttempts,
      minimumPasswordLength: edit.minimumPasswordLength
    };
    const result = await this.db.$transaction(
      async (tx) => {
        const current = await lockRolePolicy(tx);
        const requiredMfaRoleIds = await validateRolePolicy(
          tx,
          actorId,
          verified,
          current,
          edit.requiredMfaRoleIds
        );
        await tx.systemSecurityPolicy.upsert({
          where: { id: "default" },
          create: { id: "default", version: 0 },
          update: {}
        });
        const changed = await tx.systemSecurityPolicy.updateMany({
          where: { id: "default", version },
          data: { ...fields, requiredMfaRoleIds, version: { increment: 1 } }
        });
        if (!changed.count) structureConflict();
        await this.audit.write(
          {
            actorId,
            entityType: "SystemSecurityPolicy",
            entityId: "default",
            action: "system.security.update",
            metadata: { version: version + 1, requiredMfaRoleIds }
          },
          tx
        );
        return {
          ...fields,
          requiredMfaRoleIds,
          captchaRequired: captchaStatus(this.config).captchaMandated || fields.captchaRequired,
          version: version + 1
        };
      },
      { isolationLevel: "ReadCommitted" }
    );
    if (fields.captchaRequired !== undefined)
      this.publicCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }
  async sessions(current: string) {
    const rows = await this.db.staffSession.findMany({
      where: { revokedAt: null, expiresAt: { gt: new Date() }, staff: { status: "ACTIVE" } },
      include: { staff: { select: { displayName: true, sessionVersion: true } } },
      orderBy: [{ issuedAt: "desc" }, { id: "asc" }],
      take: 500
    });
    return rows
      .filter((s) => s.staff.sessionVersion === s.sessionVersion)
      .map((s) => ({
        id: s.id,
        name: s.staff.displayName,
        issuedAt: s.issuedAt,
        expiresAt: s.expiresAt,
        persistent: s.persistent,
        current: s.tokenDigest === sessionDigest(current)
      }));
  }
  async revoke(id: string, actorId: string, current: string) {
    await this.db.$transaction(async (tx) => {
      const result = await tx.staffSession.updateMany({
        where: {
          id,
          tokenDigest: { not: sessionDigest(current) },
          revokedAt: null,
          expiresAt: { gt: new Date() }
        },
        data: { revokedAt: new Date() }
      });
      if (!result.count) throw new BadRequestException("That session is no longer available.");
      await this.audit.write(
        { actorId, entityId: id, entityType: "StaffSession", action: "system.sessions.revoke" },
        tx
      );
    });
    return { revoked: true };
  }
}
