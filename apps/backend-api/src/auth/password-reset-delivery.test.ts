import { Logger } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { AuthService } from "./auth.service.js";
import type { PasswordResetMailer } from "./password-reset-mailer.js";
import type { SystemMailer } from "../system-mail/system-mailer.js";
import type { LoginProtectionService } from "./login-protection.service.js";
import type { PasswordResetProtectionService } from "./password-reset-protection.service.js";
import type { SessionRevocationStore } from "./session-revocation.store.js";
import type { ConfigService } from "@nestjs/config";
import type { JwtService } from "@nestjs/jwt";

function setup(options?: {
  appEnv?: string;
  auditFailure?: Error;
  deleteFailure?: Error;
  mailTransport?: string;
  activeDelivery?: boolean;
  nodeEnv?: string;
  sendFailure?: Error;
  status?: string;
}) {
  const staff = { id: "staff-1", email: "admin@example.test", status: options?.status ?? "ACTIVE" };
  const issuanceEvents: string[] = [];
  let saved: { id: string; staffUserId: string; tokenHash: string; expiresAt: Date } | undefined;
  const prisma = {
    passwordResetToken: {
      create: vi.fn(async ({ data }) => {
        issuanceEvents.push("create");
        return (saved = { id: "reset-1", ...data });
      }),
      updateMany: vi.fn(async () => {
        issuanceEvents.push("invalidate");
        return { count: 1 };
      }),
      deleteMany: options?.deleteFailure
        ? vi.fn().mockRejectedValue(options.deleteFailure)
        : vi.fn().mockResolvedValue({ count: 1 })
    },
    staffUser: { findUnique: vi.fn().mockResolvedValue(staff) },
    $queryRaw: vi.fn(async () => {
      issuanceEvents.push("lock");
      return [{ id: staff.id }];
    }),
    $transaction: vi.fn(async (callback: (client: unknown) => unknown) => callback(prisma))
  };
  const config = {
    get: vi.fn(
      (key: string) =>
        ({
          APP_ENV: options?.appEnv ?? "development",
          MAIL_TRANSPORT: options?.mailTransport ?? "smtp",
          NODE_ENV: options?.nodeEnv ?? "test"
        })[key]
    ),
    getOrThrow: vi.fn(
      (key: string) =>
        ({
          PASSWORD_RESET_TOKEN_SECRET: "a-password-reset-secret-with-at-least-32-characters",
          PASSWORD_RESET_TOKEN_TTL_MINUTES: 30
        })[key]
    )
  };
  const audit = {
    write: options?.auditFailure
      ? vi.fn().mockRejectedValue(options.auditFailure)
      : vi.fn().mockResolvedValue({})
  };
  const delivered: { token?: string } = {};
  const mailer = {
    sendReset: vi.fn(async (input) => {
      delivered.token = input.token;
      if (options?.sendFailure) throw options.sendFailure;
    })
  };
  const protection = {
    allow: vi.fn().mockResolvedValue(true),
    completeResponse: vi.fn().mockResolvedValue(undefined)
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as JwtService,
    config as unknown as ConfigService,
    audit as unknown as AuditService,
    {
      beforeAttempt: vi.fn(),
      failed: vi.fn(),
      succeeded: vi.fn()
    } as unknown as LoginProtectionService,
    protection as unknown as PasswordResetProtectionService,
    {
      isRevoked: vi.fn(),
      revoke: vi.fn()
    } as unknown as SessionRevocationStore,
    mailer as unknown as PasswordResetMailer,
    undefined,
    undefined,
    undefined,
    options?.activeDelivery === undefined
      ? undefined
      : ({ available: async () => options.activeDelivery } as SystemMailer)
  );
  return {
    audit,
    config,
    delivered,
    issuanceEvents,
    mailer,
    prisma,
    protection,
    saved: () => saved,
    service
  };
}

describe("password reset delivery", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    { mailTransport: "disabled", activeDelivery: true },
    { mailTransport: "smtp", activeDelivery: false }
  ])(
    "uses the active dashboard delivery policy over server mode $mailTransport",
    async (options) => {
      const fixture = setup(options);
      const response = await fixture.service.createPasswordReset("admin@example.test");
      expect(response).toEqual({
        message: "If the email exists, password reset instructions will be prepared."
      });
      const count = options.activeDelivery ? 1 : 0;
      expect(fixture.mailer.sendReset).toHaveBeenCalledTimes(count);
      expect(fixture.prisma.passwordResetToken.create).toHaveBeenCalledTimes(count);
    }
  );

  it("invalidates prior tokens and delivers one token stored as an exact HMAC digest", async () => {
    const fixture = setup();
    const response = await fixture.service.createPasswordReset("admin@example.test");
    expect(response).not.toHaveProperty("developmentResetToken");
    expect(fixture.mailer.sendReset).toHaveBeenCalledWith({
      to: "admin@example.test",
      token: expect.any(String),
      ttlMinutes: 30
    });
    expect(fixture.prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { staffUserId: "staff-1", usedAt: null },
      data: { usedAt: expect.any(Date) }
    });
    expect(fixture.saved()!.tokenHash).toMatch(/^v1:[a-f0-9]{64}$/u);
    expect(fixture.saved()!.tokenHash).not.toContain(fixture.delivered.token!);
  });

  it("serializes reset issuance for one account before invalidating and creating tokens", async () => {
    const fixture = setup();

    await fixture.service.createPasswordReset("admin@example.test");

    expect(fixture.issuanceEvents).toEqual(["lock", "invalidate", "create"]);
  });

  it.each([{ found: false }, { found: true, status: "DISABLED" }])(
    "does not create or deliver a token for a missing or disabled account: %o",
    async ({ found, status }) => {
      const fixture = setup({ status });
      if (!found) fixture.prisma.staffUser.findUnique.mockResolvedValue(null);
      await expect(fixture.service.createPasswordReset("unknown@example.test")).resolves.toEqual({
        message: "If the email exists, password reset instructions will be prepared."
      });
      expect(fixture.prisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(fixture.mailer.sendReset).not.toHaveBeenCalled();
    }
  );

  it("returns the same response and skips account lookup when issuance is suppressed", async () => {
    const fixture = setup();
    fixture.protection.allow.mockResolvedValue(false);

    await expect(
      fixture.service.createPasswordReset("admin@example.test", "203.0.113.20")
    ).resolves.toEqual({
      message: "If the email exists, password reset instructions will be prepared."
    });

    expect(fixture.prisma.staffUser.findUnique).not.toHaveBeenCalled();
    expect(fixture.mailer.sendReset).not.toHaveBeenCalled();
    expect(fixture.protection.completeResponse).toHaveBeenCalledOnce();
  });

  it("removes only the new token and writes a sanitized audit event after delivery failure", async () => {
    const fixture = setup({ sendFailure: new Error("SMTP password secret and reset token") });
    await expect(fixture.service.createPasswordReset("admin@example.test")).resolves.toEqual({
      message: "If the email exists, password reset instructions will be prepared."
    });
    expect(fixture.prisma.passwordResetToken.deleteMany).toHaveBeenCalledWith({
      where: { id: "reset-1" }
    });
    expect(fixture.audit.write).toHaveBeenCalledWith({
      action: "auth.password_reset_delivery_failed",
      actorId: "staff-1",
      entityId: "staff-1",
      entityType: "StaffUser",
      metadata: { channel: "smtp" }
    });
    expect(JSON.stringify(fixture.audit.write.mock.calls)).not.toContain("secret");
  });

  it.each([
    { appEnv: "development", nodeEnv: "development" },
    { appEnv: "test", nodeEnv: "development" },
    { appEnv: "development", nodeEnv: "production" },
    { appEnv: "test", nodeEnv: "production" },
    { appEnv: "local", nodeEnv: "production" },
    { appEnv: "staging", nodeEnv: "development" },
    { appEnv: "staging", nodeEnv: "production" },
    { appEnv: "production", nodeEnv: "development" },
    { appEnv: "production", nodeEnv: "production" }
  ])(
    "disabled delivery issues no token for APP_ENV=$appEnv NODE_ENV=$nodeEnv",
    async ({ appEnv, nodeEnv }) => {
      const fixture = setup({ appEnv, mailTransport: "disabled", nodeEnv });
      const response = await fixture.service.createPasswordReset("admin@example.test");
      expect(response).not.toHaveProperty("developmentResetToken");
      expect(fixture.prisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(fixture.mailer.sendReset).not.toHaveBeenCalled();
    }
  );

  it.each([
    {
      expectedLog: "Password reset token cleanup failed after delivery failure.",
      failure: "delete",
      options: { deleteFailure: new Error("database secret") }
    },
    {
      expectedLog: "Password reset delivery failure audit could not be recorded.",
      failure: "audit",
      options: { auditFailure: new Error("audit secret") }
    }
  ])(
    "keeps the generic response when secondary $failure handling rejects",
    async ({ expectedLog, options }) => {
      const errorLog = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
      const fixture = setup({
        ...options,
        sendFailure: new Error("SMTP password secret and reset token")
      });

      await expect(fixture.service.createPasswordReset("admin@example.test")).resolves.toEqual({
        message: "If the email exists, password reset instructions will be prepared."
      });
      expect(fixture.audit.write).toHaveBeenCalled();
      expect(errorLog).toHaveBeenCalledWith(expectedLog);
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain("secret");
    }
  );
});
