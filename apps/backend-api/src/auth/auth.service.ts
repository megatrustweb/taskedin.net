import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException
} from "@nestjs/common";
import { MfaService } from "../system-security/mfa.service.js";
import { registerSession, sessionDigest } from "../system-security/session-registration.js";
import { SecurityPolicy } from "../system-security/security-policy.js";
import { StaffInvitations } from "../system-mail/staff-invitations.js";
import { SystemMailer } from "../system-mail/system-mailer.js";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { JwtSignOptions } from "@nestjs/jwt";
import { Prisma } from "@taskedin/database/client";
import argon2 from "argon2";
import { toAuthenticatedStaff } from "../common/authenticated-staff.js";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { buildAdminSessionCookieOptions } from "./auth-session.js";
import { AuthInvalidCredentialsException } from "./login-protection.exception.js";
import { LoginProtectionService } from "./login-protection.service.js";
import { PasswordResetMailer } from "./password-reset-mailer.js";
import { PasswordResetProtectionService } from "./password-reset-protection.service.js";
import { createPasswordResetToken, digestPasswordResetToken } from "./password-reset-token.js";
import { SessionRevocationStore } from "./session-revocation.store.js";

const DUMMY_LOGIN_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$rmINRIcLDaGMxjHaEhYMrQ$ap2ro0H0UlyWJbP5sIU1XDfqUtIu9TckuBYnE1/AwsI";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(JwtService)
    private readonly jwt: JwtService,
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject(AuditService)
    private readonly audit: AuditService,
    @Inject(LoginProtectionService)
    private readonly loginProtection: LoginProtectionService,
    @Inject(PasswordResetProtectionService)
    private readonly passwordResetProtection: PasswordResetProtectionService,
    @Inject(SessionRevocationStore)
    private readonly sessionRevocations: SessionRevocationStore,
    @Inject(PasswordResetMailer)
    private readonly passwordResetMailer?: PasswordResetMailer,
    @Inject(MfaService) private readonly mfa?: MfaService,
    @Inject(SecurityPolicy) private readonly security?: SecurityPolicy,
    @Inject(StaffInvitations) private readonly invites?: StaffInvitations,
    @Inject(SystemMailer) private readonly systemMail?: SystemMailer
  ) {}

  async login(
    email: string,
    password: string,
    rememberMe = false,
    source = "unknown",
    code?: string
  ) {
    const attempt = await this.loginProtection.beforeAttempt({ email, source });
    const staff = await this.prisma.staffUser.findUnique({
      where: { email },
      include: {
        role: {
          include: {
            permissions: { include: { permission: true } }
          }
        }
      }
    });

    const passwordValid = await argon2.verify(
      staff?.passwordHash ?? DUMMY_LOGIN_PASSWORD_HASH,
      password
    );
    if (!staff?.passwordHash || !passwordValid) {
      const failure = await this.loginProtection.failed(attempt);
      throw new AuthInvalidCredentialsException(failure.attemptsRemaining);
    }

    if (staff.status !== "ACTIVE") {
      await this.audit.write({
        actorId: staff.id,
        action: "auth.disabled_login_attempt",
        entityType: "StaffUser",
        entityId: staff.id
      });
      const failure = await this.loginProtection.failed(attempt);
      throw new AuthInvalidCredentialsException(failure.attemptsRemaining);
    }

    const verification = await this.mfa?.verify(staff.id, code);
    if (verification === "required")
      throw new BadRequestException({
        code: "MFA_REQUIRED",
        message: "Verification code required."
      });
    if (verification === "invalid") {
      const failure = await this.loginProtection.failed(attempt);
      throw new AuthInvalidCredentialsException(failure.attemptsRemaining);
    }
    await this.loginProtection.succeeded(attempt);
    const session = await this.issueSession(staff, rememberMe, {
      factorChecked: verification === "ok"
    });

    const lastLoginAt = new Date();
    await this.prisma.staffUser.update({
      where: { id: staff.id },
      data: { lastLoginAt }
    });
    await this.audit.write({
      actorId: staff.id,
      action: "auth.login",
      entityType: "StaffUser",
      entityId: staff.id,
      metadata: { rememberMe: session.persistent }
    });

    return {
      ...session,
      staff: toAuthenticatedStaff({ ...staff, lastLoginAt })
    };
  }

  sessionCookieOptions(rememberMe: boolean, days?: number) {
    return buildAdminSessionCookieOptions({
      nodeEnv: this.config.getOrThrow<string>("NODE_ENV"),
      rememberMe,
      rememberMeDays: days ?? this.config.getOrThrow<number>("AUTH_REMEMBER_ME_DAYS")
    });
  }

  async issueSession(
    input: { id: string; email: string; sessionVersion: number },
    rememberMe: boolean,
    verification: { factorChecked?: boolean; rotatedFrom?: string } = {}
  ) {
    const policy = await this.security?.read();
    const persistent = rememberMe && (policy?.allowRemember ?? true);
    const days = policy?.rememberDays ?? this.config.getOrThrow<number>("AUTH_REMEMBER_ME_DAYS");
    const expiresIn = persistent
      ? days + "d"
      : policy?.sessionMinutes
        ? policy.sessionMinutes + "m"
        : this.config.getOrThrow<string>("JWT_EXPIRES_IN");
    const jti = randomUUID();
    const accessToken = await this.jwt.signAsync(
      {
        sub: input.id,
        email: input.email,
        sv: input.sessionVersion,
        rm: persistent,
        jti
      },
      { expiresIn: expiresIn as JwtSignOptions["expiresIn"] }
    );
    const payload = this.jwt.decode<{ exp?: number }>(accessToken);
    if (!payload?.exp) throw new Error("Unable to determine the staff session expiration.");
    const expiresAt = new Date(payload.exp * 1000);
    if (this.security)
      await registerSession(
        this.prisma,
        {
          staffId: input.id,
          tokenDigest: sessionDigest(jti),
          sessionVersion: input.sessionVersion,
          persistent,
          expiresAt
        },
        verification
      );
    return { accessToken, sessionExpiresAt: expiresAt.toISOString(), persistent, days };
  }

  async revokeSession(jti: string, expiresAtMs: number): Promise<void> {
    if (!jti || !Number.isFinite(expiresAtMs)) {
      throw new UnauthorizedException("Authentication required.");
    }
    await this.sessionRevocations.revoke(jti, expiresAtMs);
    if (this.security)
      await this.prisma.staffSession.updateMany({
        where: { tokenDigest: sessionDigest(jti), revokedAt: null },
        data: { revokedAt: new Date() }
      });
  }

  async createPasswordReset(email: string, source = "unknown") {
    const startedAt = Date.now();
    const response = {
      message: "If the email exists, password reset instructions will be prepared."
    };
    try {
      if (!(await this.passwordResetProtection.allow({ email, source }))) return response;
      if (
        this.config.get("MAIL_TRANSPORT") !== "smtp" ||
        (this.invites && !(await this.invites.available()))
      )
        return response;
      const staff = await this.prisma.staffUser.findUnique({ where: { email } });
      if (!staff || staff.status !== "ACTIVE") return response;

      const { token, tokenHash } = createPasswordResetToken(
        this.config.getOrThrow<string>("PASSWORD_RESET_TOKEN_SECRET")
      );
      const ttl = this.config.getOrThrow<number>("PASSWORD_RESET_TOKEN_TTL_MINUTES");
      const resetToken = await this.prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw(
          Prisma.sql`SELECT "id" FROM "StaffUser" WHERE "id" = ${staff.id} FOR UPDATE`
        );
        const invalidatedAt = new Date();
        await transaction.passwordResetToken.updateMany({
          where: { staffUserId: staff.id, usedAt: null },
          data: { usedAt: invalidatedAt }
        });
        return transaction.passwordResetToken.create({
          data: {
            staffUserId: staff.id,
            tokenHash,
            expiresAt: new Date(invalidatedAt.getTime() + ttl * 60_000)
          }
        });
      });

      if (this.config.get("MAIL_TRANSPORT") === "smtp") {
        try {
          if (!this.passwordResetMailer) throw new Error("Password reset mailer is unavailable.");
          await this.passwordResetMailer.sendReset({ to: staff.email, token, ttlMinutes: ttl });
        } catch {
          try {
            await this.prisma.passwordResetToken.deleteMany({ where: { id: resetToken.id } });
          } catch {
            this.logger.error("Password reset token cleanup failed after delivery failure.");
          }
          try {
            await this.audit.write({
              actorId: staff.id,
              action: "auth.password_reset_delivery_failed",
              entityType: "StaffUser",
              entityId: staff.id,
              metadata: { channel: "smtp" }
            });
          } catch {
            this.logger.error("Password reset delivery failure audit could not be recorded.");
          }
        }
        return response;
      }

      return response;
    } finally {
      await this.passwordResetProtection.completeResponse(startedAt);
    }
  }

  async resetPassword(token: string, password: string) {
    await this.security?.checkPassword(password);
    if (token.startsWith("setup_") && this.invites) return this.invites.accept(token, password);
    const tokenHash = digestPasswordResetToken(
      token,
      this.config.getOrThrow<string>("PASSWORD_RESET_TOKEN_SECRET")
    );
    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, staffUserId: true, usedAt: true, expiresAt: true }
    });
    if (!row || row.usedAt || row.expiresAt <= new Date()) {
      throw new UnauthorizedException("Invalid reset token.");
    }

    const passwordHash = await argon2.hash(password);
    await this.prisma.$transaction(async (transaction) => {
      const usedAt = new Date();
      const claimed = await transaction.passwordResetToken.updateMany({
        where: { id: row.id, usedAt: null, expiresAt: { gt: usedAt } },
        data: { usedAt }
      });
      if (claimed.count !== 1) {
        throw new UnauthorizedException("Invalid reset token.");
      }
      await transaction.staffUser.update({
        where: { id: row.staffUserId },
        data: { passwordHash, version: { increment: 1 }, sessionVersion: { increment: 1 } }
      });
      await transaction.passwordResetToken.updateMany({
        where: { staffUserId: row.staffUserId, usedAt: null },
        data: { usedAt }
      });
      await this.audit.write(
        {
          actorId: row.staffUserId,
          action: "auth.password_reset_completed",
          entityType: "StaffUser",
          entityId: row.staffUserId
        },
        transaction
      );
    });
    this.systemMail?.passwordChanged(row.staffUserId);
    return { message: "Password reset completed." };
  }
}
import { randomUUID } from "node:crypto";
