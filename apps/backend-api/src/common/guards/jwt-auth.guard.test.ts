import { describe, expect, it, vi } from "vitest";
import { JwtAuthGuard } from "./jwt-auth.guard.js";

function context() {
  const request = { headers: { authorization: "Bearer token" } };
  return {
    request,
    context: {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: () => ({ getRequest: () => request })
    } as never
  };
}

describe("JwtAuthGuard versioned sessions", () => {
  it.each([
    { sessions: [{ revokedAt: new Date() }], mfa: null },
    { sessions: [], mfa: { enabledAt: new Date() } }
  ])(
    "rejects persisted revocations and pre-enrollment cookies after MFA activation",
    async (state) => {
      const { context: execution } = context();
      const guard = new JwtAuthGuard(
        {
          verifyAsync: async () => ({ sub: "staff", sv: 2, jti: "nonce", exp: 1_900_000_000 })
        } as never,
        {
          staffUser: {
            findUnique: async () => ({ id: "staff", status: "ACTIVE", sessionVersion: 2, ...state })
          }
        } as never,
        { getAllAndOverride: () => false } as never,
        { isRevoked: async () => false } as never
      );
      await expect(guard.canActivate(execution)).rejects.toMatchObject({ status: 401 });
    }
  );
  it.each([
    { sub: "staff-1", email: "a@b.test" },
    { sub: "staff-1", email: "a@b.test", sv: 1 }
  ])("rejects missing or stale session versions", async (payload) => {
    const { context: execution } = context();
    const jwt = { verifyAsync: vi.fn().mockResolvedValue(payload) };
    const prisma = {
      staffUser: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ id: "staff-1", status: "ACTIVE", sessionVersion: 2 })
      }
    };
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) };
    const revocations = { isRevoked: vi.fn().mockResolvedValue(false) };
    const guard = new JwtAuthGuard(
      jwt as never,
      prisma as never,
      reflector as never,
      revocations as never
    );
    await expect(guard.canActivate(execution)).rejects.toMatchObject({ status: 401 });
  });

  it("accepts only an active account with the matching session version", async () => {
    const { context: execution, request } = context();
    const jwt = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: "staff-1",
        email: "a@b.test",
        sv: 2,
        rm: true,
        jti: "session-a",
        exp: 1_800_000_000
      })
    };
    const prisma = {
      staffUser: {
        findUnique: vi.fn().mockResolvedValue({
          id: "staff-1",
          email: "a@b.test",
          displayName: "Admin",
          status: "ACTIVE",
          lastLoginAt: null,
          version: 1,
          sessionVersion: 2,
          role: {
            id: "role-1",
            key: "super_admin",
            nameAr: "مدير",
            nameEn: "Admin",
            permissions: []
          }
        })
      }
    };
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) };
    const revocations = { isRevoked: vi.fn().mockResolvedValue(false) };
    const guard = new JwtAuthGuard(
      jwt as never,
      prisma as never,
      reflector as never,
      revocations as never
    );
    await expect(guard.canActivate(execution)).resolves.toBe(true);
    expect(request).toMatchObject({
      sessionJti: "session-a",
      sessionRememberMe: true,
      sessionTransport: "bearer",
      staff: { id: "staff-1" }
    });
  });

  it("rejects a valid session after its jti is revoked", async () => {
    const { context: execution } = context();
    const jwt = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: "staff-1",
        email: "a@b.test",
        sv: 2,
        jti: "session-a",
        exp: 1_800_000_000
      })
    };
    const prisma = {
      staffUser: {
        findUnique: vi.fn().mockResolvedValue({
          id: "staff-1",
          status: "ACTIVE",
          sessionVersion: 2
        })
      }
    };
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) };
    const revocations = { isRevoked: vi.fn().mockResolvedValue(true) };
    const guard = new JwtAuthGuard(
      jwt as never,
      prisma as never,
      reflector as never,
      revocations as never
    );

    await expect(guard.canActivate(execution)).rejects.toMatchObject({ status: 401 });
  });
});
