import argon2 from "argon2";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { AuthService } from "./auth.service.js";
import { AuthLoginRateLimitException } from "./login-protection.exception.js";
import type { LoginProtectionService } from "./login-protection.service.js";
import type { PasswordResetProtectionService } from "./password-reset-protection.service.js";
import type { SessionRevocationStore } from "./session-revocation.store.js";
import type { ConfigService } from "@nestjs/config";
import type { JwtService } from "@nestjs/jwt";

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await argon2.hash("valid-password");
});

function createService() {
  const staff = {
    id: "staff-1",
    email: "admin@example.test",
    passwordHash,
    displayName: "Admin User",
    status: "ACTIVE",
    lastLoginAt: null,
    version: 1,
    sessionVersion: 1,
    role: {
      id: "role-1",
      key: "super_admin",
      nameAr: "مدير عام",
      nameEn: "Super Admin",
      permissions: []
    }
  };
  const prisma = {
    staffUser: {
      findUnique: vi.fn().mockResolvedValue(staff),
      update: vi.fn().mockResolvedValue(staff)
    },
    passwordResetToken: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    $queryRaw: vi.fn().mockResolvedValue([]),
    $transaction: vi.fn(async (callback: (client: unknown) => unknown) => callback(prisma))
  };
  const jwt = {
    signAsync: vi.fn().mockResolvedValue("signed-token"),
    decode: vi.fn().mockReturnValue({ exp: Date.parse("2026-09-12T10:00:00.000Z") / 1000 })
  };
  const config = {
    getOrThrow: vi.fn((key: string) => {
      const values: Record<string, string | number> = {
        AUTH_REMEMBER_ME_DAYS: 30,
        JWT_EXPIRES_IN: "1h",
        NODE_ENV: "test",
        PASSWORD_RESET_TOKEN_SECRET: "a-password-reset-secret-with-at-least-32-characters"
      };
      return values[key];
    })
  };
  const audit = { write: vi.fn().mockResolvedValue({}) };
  const loginProtection = {
    beforeAttempt: vi.fn().mockResolvedValue({
      accountKey: "account-hmac",
      sourceKey: "source-hmac"
    }),
    failed: vi.fn().mockResolvedValue(undefined),
    succeeded: vi.fn().mockResolvedValue(undefined)
  };
  const passwordResetProtection = {
    allow: vi.fn().mockResolvedValue(true),
    completeResponse: vi.fn().mockResolvedValue(undefined)
  };
  const sessionRevocations = {
    isRevoked: vi.fn().mockResolvedValue(false),
    revoke: vi.fn().mockResolvedValue(undefined)
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    audit as unknown as AuditService,
    loginProtection as unknown as LoginProtectionService,
    passwordResetProtection as unknown as PasswordResetProtectionService,
    sessionRevocations as unknown as SessionRevocationStore,
    undefined
  );

  return {
    audit,
    jwt,
    loginProtection,
    passwordResetProtection,
    prisma,
    service,
    sessionRevocations,
    staff
  };
}

describe("AuthService login sessions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { expectedExpiry: "1h", rememberMe: false },
    { expectedExpiry: "30d", rememberMe: true }
  ])(
    "uses $expectedExpiry for rememberMe=$rememberMe and gives the token a revocable id",
    async ({ expectedExpiry, rememberMe }) => {
      const { audit, jwt, loginProtection, service } = createService();

      await expect(
        service.login("admin@example.test", "valid-password", rememberMe, "203.0.113.20")
      ).resolves.toMatchObject({
        accessToken: "signed-token",
        sessionExpiresAt: "2026-09-12T10:00:00.000Z"
      });

      expect(jwt.signAsync).toHaveBeenCalledWith(
        {
          sub: "staff-1",
          email: "admin@example.test",
          sv: 1,
          rm: rememberMe,
          jti: expect.any(String)
        },
        { expiresIn: expectedExpiry }
      );
      expect(audit.write).toHaveBeenCalledWith(
        expect.objectContaining({ metadata: { rememberMe } })
      );
      expect(loginProtection.beforeAttempt).toHaveBeenCalledWith({
        email: "admin@example.test",
        source: "203.0.113.20"
      });
      expect(loginProtection.succeeded).toHaveBeenCalledWith({
        accountKey: "account-hmac",
        sourceKey: "source-hmac"
      });
    }
  );

  it.each([
    { expectedExpiry: "1h", rememberMe: false },
    { expectedExpiry: "30d", rememberMe: true }
  ])("reissues a $expectedExpiry versioned session", async ({ expectedExpiry, rememberMe }) => {
    const { jwt, service } = createService();

    await service.issueSession(
      { id: "staff-1", email: "admin@example.test", sessionVersion: 2 },
      rememberMe
    );

    expect(jwt.signAsync).toHaveBeenCalledWith(
      {
        sub: "staff-1",
        email: "admin@example.test",
        sv: 2,
        rm: rememberMe,
        jti: expect.any(String)
      },
      { expiresIn: expectedExpiry }
    );
  });

  it("revokes exactly the current session until its expiry", async () => {
    const { service, sessionRevocations } = createService();

    await service.revokeSession("session-a", 2_000);

    expect(sessionRevocations.revoke).toHaveBeenCalledWith("session-a", 2_000);
  });

  it("performs one dummy verification and records an unknown account failure", async () => {
    const { loginProtection, prisma, service } = createService();
    prisma.staffUser.findUnique.mockResolvedValue(null);
    loginProtection.failed.mockResolvedValue({ attemptsRemaining: 3 });
    const verify = vi.spyOn(argon2, "verify").mockResolvedValue(false);

    await expect(
      service.login("unknown@example.test", "wrong-password", false, "203.0.113.20")
    ).rejects.toMatchObject({
      response: {
        attemptsRemaining: 3,
        code: "AUTH_INVALID_CREDENTIALS",
        message: "Invalid credentials."
      },
      status: 401
    });

    expect(verify).toHaveBeenCalledOnce();
    expect(loginProtection.failed).toHaveBeenCalledOnce();
  });

  it("records wrong-password and disabled-account failures through the same boundary", async () => {
    const wrong = createService();
    wrong.loginProtection.failed.mockResolvedValue({ attemptsRemaining: 2 });
    vi.spyOn(argon2, "verify").mockResolvedValueOnce(false);
    await expect(
      wrong.service.login("admin@example.test", "wrong-password", false, "203.0.113.20")
    ).rejects.toMatchObject({ response: { attemptsRemaining: 2 }, status: 401 });
    expect(wrong.loginProtection.failed).toHaveBeenCalledOnce();

    vi.restoreAllMocks();
    const disabled = createService();
    disabled.loginProtection.failed.mockResolvedValue({ attemptsRemaining: 2 });
    disabled.prisma.staffUser.findUnique.mockResolvedValue({
      ...disabled.staff,
      status: "DISABLED"
    });
    await expect(
      disabled.service.login("admin@example.test", "valid-password", false, "203.0.113.20")
    ).rejects.toMatchObject({ response: { attemptsRemaining: 2 }, status: 401 });
    expect(disabled.loginProtection.failed).toHaveBeenCalledOnce();
    expect(disabled.audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.disabled_login_attempt" })
    );
  });

  it("returns the account threshold 429 from the fifth invalid credential", async () => {
    const { loginProtection, service } = createService();
    vi.spyOn(argon2, "verify").mockResolvedValue(false);
    loginProtection.failed.mockRejectedValue(new AuthLoginRateLimitException(60_000));

    await expect(
      service.login("admin@example.test", "wrong-password", false, "203.0.113.20")
    ).rejects.toBeInstanceOf(AuthLoginRateLimitException);
  });

  it("uses an exact reset-token lookup instead of scanning active Argon2 rows", async () => {
    const { prisma, service } = createService();

    await expect(service.resetPassword("unknown-token", "replacement-password")).rejects.toThrow(
      "Invalid reset token."
    );

    expect(prisma.passwordResetToken.findMany).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: expect.stringMatching(/^v1:[a-f0-9]{64}$/u) },
      select: { id: true, staffUserId: true, usedAt: true, expiresAt: true }
    });
    expect(JSON.stringify(prisma.passwordResetToken.findUnique.mock.calls)).not.toContain(
      "unknown-token"
    );
  });

  it.each([
    { expiresAt: new Date(Date.now() - 1), usedAt: null },
    { expiresAt: new Date(Date.now() + 60_000), usedAt: new Date() }
  ])("rejects expired and previously used exact reset tokens: %o", async (tokenState) => {
    const { prisma, service } = createService();
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: "token-1",
      staffUserId: "staff-1",
      ...tokenState
    });

    await expect(service.resetPassword("token", "replacement-password")).rejects.toThrow(
      "Invalid reset token."
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects a concurrent replay when the atomic token claim loses", async () => {
    const { prisma, service } = createService();
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: "token-1",
      staffUserId: "staff-1",
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000)
    });
    prisma.passwordResetToken.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(service.resetPassword("token", "replacement-password")).rejects.toThrow(
      "Invalid reset token."
    );
    expect(prisma.staffUser.update).not.toHaveBeenCalled();
  });

  it("invalidates sessions and every outstanding reset token after a password reset", async () => {
    const { prisma, service } = createService();
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: "token-1",
      staffUserId: "staff-1",
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000)
    });

    await service.resetPassword("valid-password", "replacement-password");

    expect(prisma.staffUser.update).toHaveBeenCalledWith({
      where: { id: "staff-1" },
      data: {
        passwordHash: expect.any(String),
        version: { increment: 1 },
        sessionVersion: { increment: 1 }
      }
    });
    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { staffUserId: "staff-1", usedAt: null },
      data: { usedAt: expect.any(Date) }
    });
  });
});
