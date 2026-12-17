import { describe, expect, it, vi } from "vitest";
import { ConflictException, ForbiddenException } from "@nestjs/common";
import { StaffPasswordService } from "./staff-password.service.js";
import { StaffPasswordController } from "./staff-password.controller.js";
import { randomUUID } from "node:crypto";

const input = { expectedVersion: 2, password: randomUUID(), newPassword: randomUUID() };
vi.mock("argon2", () => ({ default: { hash: vi.fn(async () => "digest") } }));

function setup(role = "super_admin", status = "ACTIVE") {
  const staffUser = {
    findUnique: vi
      .fn()
      .mockResolvedValueOnce({
        status: "ACTIVE",
        id: "operator",
        role: {
          key: role,
          permissions: ["staff.read", "staff.write"].map((key) => ({ permission: { key } }))
        }
      })
      .mockResolvedValue({ status, version: 2 }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 })
  };
  const tx = {
    $queryRaw: vi.fn(),
    staffUser,
    staffSession: {
      findFirst: vi.fn().mockResolvedValue({ sessionVersion: 2, staff: { sessionVersion: 2 } }),
      updateMany: vi.fn()
    },
    staffInvitation: { deleteMany: vi.fn() },
    staffMfa: { deleteMany: vi.fn() },
    passwordResetToken: { updateMany: vi.fn() }
  };
  const db = { $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) };
  const audit = { write: vi.fn() };
  const mfa = { stepUp: vi.fn().mockResolvedValue({ enabled: false }) };
  const policy = { checkPassword: vi.fn() };
  const mail = { passwordChanged: vi.fn() };
  const service = new StaffPasswordService(
    db as never,
    audit as never,
    policy as never,
    mfa as never,
    mail as never
  );
  return {
    change: () => service.change("operator", "token", "target", input),
    tx,
    audit,
    mfa,
    policy,
    mail
  };
}

describe("staff password administration", () => {
  it("denies an ordinary writer at the endpoint", () => {
    const change = vi.fn();
    const endpoint = new StaffPasswordController({ change } as never);
    expect(() =>
      endpoint.change(
        { sessionJti: "fixture", staff: { role: { key: "editor" } } } as never,
        "target",
        input
      )
    ).toThrow(ForbiddenException);
    expect(change).not.toHaveBeenCalled();
  });
  it("rechecks rights and version before rotating credentials", async () => {
    const role = setup("editor");
    await expect(role.change()).rejects.toThrow(ForbiddenException);
    expect(role.tx.staffUser.updateMany).not.toHaveBeenCalled();
    const stale = setup();
    stale.tx.staffUser.findUnique.mockResolvedValue({ status: "ACTIVE", version: 3 });
    await expect(stale.change()).rejects.toThrow(ConflictException);
    const archived = setup("super_admin", "ARCHIVED");
    await expect(archived.change()).rejects.toThrow(ConflictException);
    const revoked = setup();
    revoked.tx.staffSession.findFirst.mockResolvedValue(null);
    await expect(revoked.change()).rejects.toThrow(ForbiddenException);
  });
  it("checks staff password rules and verifies the operator", async () => {
    const s = setup();
    s.mfa.stepUp.mockRejectedValue(new ForbiddenException());
    await expect(s.change()).rejects.toThrow(ForbiddenException);
    expect(s.policy.checkPassword).toHaveBeenCalledWith(input.newPassword);
    expect(s.tx.staffUser.updateMany).not.toHaveBeenCalled();
    expect(s.mail.passwordChanged).not.toHaveBeenCalled();
  });
  it("invalidates old access and keeps account status and active MFA", async () => {
    const s = setup("super_admin", "DISABLED");
    await expect(s.change()).resolves.toEqual({ id: "target", version: 3 });
    expect(s.tx.staffUser.updateMany).toHaveBeenCalledWith({
      where: { id: "target", version: 2, status: "DISABLED" },
      data: { passwordHash: "digest", sessionVersion: { increment: 1 }, version: { increment: 1 } }
    });
    expect(s.tx.staffMfa.deleteMany).toHaveBeenCalledWith({
      where: { staffId: "target", enabledAt: null }
    });
    expect(s.tx.staffSession.updateMany).toHaveBeenCalledOnce();
    expect(s.tx.staffInvitation.deleteMany).toHaveBeenCalledOnce();
    expect(s.tx.passwordResetToken.updateMany).toHaveBeenCalledOnce();
    expect(s.audit.write.mock.calls[0]?.[0]).toEqual({
      actorId: "operator",
      entityId: "target",
      entityType: "StaffUser",
      action: "staff.password_change",
      metadata: { expectedVersion: 2, finalVersion: 3 }
    });
    expect(s.mail.passwordChanged).toHaveBeenCalledWith("target");
  });
});
