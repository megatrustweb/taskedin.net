import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@taskedin/database/client";
import { checkRoleAssignment, checkRoleRemoval, validateRolePolicy } from "./role-enrollment.js";
import { registerSession } from "./session-registration.js";
import { MfaService } from "./mfa.service.js";

function setup() {
  const tx = {
    $queryRaw: vi.fn(),
    systemSecurityPolicy: {
      findUnique: vi.fn().mockResolvedValue({ requiredMfaRoleIds: ["finance"] })
    },
    staffMfa: { count: vi.fn().mockResolvedValue(1), deleteMany: vi.fn() },
    role: { count: vi.fn().mockResolvedValue(1) },
    staffUser: { count: vi.fn().mockResolvedValue(0), findUnique: vi.fn() },
    staffSession: { upsert: vi.fn() }
  };
  const db = { ...tx, $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx) };
  return { db, tx, client: tx as unknown as Prisma.TransactionClient };
}
describe("mandatory role verification", () => {
  it("leaves opt-in enrollment unchanged on ordinary policy updates", async () => {
    const { client, tx } = setup();
    expect(await validateRolePolicy(client, "operator", false, ["finance"])).toEqual(["finance"]);
    expect(await validateRolePolicy(client, "operator", false, [], [])).toEqual([]);
    expect(tx.staffMfa.count).not.toHaveBeenCalled();
  });
  it("requires step up and verifies the operator is still enrolled", async () => {
    const { client, tx } = setup();
    await expect(
      validateRolePolicy(client, "operator", false, [], ["finance"])
    ).rejects.toMatchObject({ status: 403 });
    tx.staffMfa.count.mockResolvedValue(0);
    await expect(
      validateRolePolicy(client, "operator", true, [], ["finance"])
    ).rejects.toMatchObject({ status: 403 });
  });
  it("rejects unknown roles and reports pending enrollments without naming staff", async () => {
    const { client, tx } = setup();
    tx.role.count.mockResolvedValueOnce(0);
    await expect(
      validateRolePolicy(client, "operator", true, [], ["unknown"])
    ).rejects.toMatchObject({ status: 400 });
    tx.staffUser.count.mockResolvedValueOnce(2);
    await expect(
      validateRolePolicy(client, "operator", true, [], ["finance"])
    ).rejects.toMatchObject({
      status: 409,
      response: { code: "MFA_ROLE_MEMBERS_PENDING", missing: 2 }
    });
    expect(await validateRolePolicy(client, "operator", true, [], ["finance"])).toEqual([
      "finance"
    ]);
  });
  it("requires enrollment before creation, transfer or bulk replacement into a protected role", async () => {
    const { client, tx } = setup();
    await expect(checkRoleAssignment(client, ["finance"], "finance")).rejects.toMatchObject({
      status: 409
    });
    tx.staffMfa.count.mockResolvedValueOnce(0);
    await expect(
      checkRoleAssignment(client, ["finance"], "finance", "member")
    ).rejects.toMatchObject({ status: 409 });
    await checkRoleAssignment(client, ["finance"], "finance", "member");
    await expect(checkRoleRemoval(client, "finance")).rejects.toMatchObject({
      response: { code: "MFA_ROLE_REQUIRED" }
    });
    tx.staffUser.count.mockResolvedValueOnce(2);
    await expect(checkRoleRemoval(client, "other", "finance")).rejects.toMatchObject({
      response: { missing: 2 }
    });
    await checkRoleRemoval(client, "other", "finance");
  });
  it("cannot issue a session for a required account missing enrollment", async () => {
    const { db, tx } = setup();
    tx.staffUser.findUnique.mockResolvedValue({
      status: "ACTIVE",
      sessionVersion: 1,
      roleId: "finance",
      mfa: null
    });
    await expect(
      registerSession(db as never, {
        staffId: "staff",
        sessionVersion: 1,
        tokenDigest: "digest",
        persistent: false,
        expiresAt: new Date()
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(tx.staffSession.upsert).not.toHaveBeenCalled();
  });
  it("keeps the factor active even if the member posts a direct disable request with proof", async () => {
    const { db, tx } = setup();
    const service = new MfaService(db as never, {} as never, {} as never);
    vi.spyOn(service, "stepUp").mockResolvedValue({ email: "staff@example.test", enabled: true });
    tx.staffUser.count.mockResolvedValue(1);
    await expect(service.disable("member", { password: "mock" }, "current")).rejects.toMatchObject({
      response: { code: "MFA_ROLE_REQUIRED" }
    });
    expect(tx.staffMfa.deleteMany).not.toHaveBeenCalled();
  });
});
