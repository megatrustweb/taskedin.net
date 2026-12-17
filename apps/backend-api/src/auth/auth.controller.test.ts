import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { AuthController } from "./auth.controller.js";
import { IS_PUBLIC_KEY } from "../common/decorators/permissions.decorator.js";
import { ADMIN_SESSION_COOKIE } from "./auth-session.js";
import type { AuthService } from "./auth.service.js";
import type { LoginDto } from "./dto/auth.dto.js";
import type { ProfileService } from "./profile.service.js";

const staff = {
  id: "staff-1",
  email: "admin@example.test",
  displayName: "Admin User",
  status: "ACTIVE",
  lastLoginAt: "2026-08-13T10:00:00.000Z",
  role: null,
  roles: [],
  permissions: [],
  version: 1
};

describe("AuthController", () => {
  it("sets the private cookie without exposing its JWT in the login response", async () => {
    const cookieOptions = { httpOnly: true, path: "/api/v1", sameSite: "strict" as const };
    const auth = {
      login: vi.fn().mockResolvedValue({
        accessToken: "private-token",
        sessionExpiresAt: "2026-09-12T10:00:00.000Z",
        staff
      }),
      sessionCookieOptions: vi.fn().mockReturnValue(cookieOptions)
    };
    const response = { cookie: vi.fn() } as unknown as Response;
    const controller = new AuthController(auth as unknown as AuthService, {} as ProfileService);

    const request = { ip: "203.0.113.20" } as Request;
    const result = await controller.login(
      {
        email: "admin@example.test",
        password: "not-returned",
        rememberMe: true
      } as LoginDto,
      request,
      response
    );

    expect(auth.login).toHaveBeenCalledWith(
      "admin@example.test",
      "not-returned",
      true,
      "203.0.113.20",
      undefined
    );
    expect(response.cookie).toHaveBeenCalledWith(
      ADMIN_SESSION_COOKIE,
      "private-token",
      cookieOptions
    );
    expect(result).toEqual({
      sessionExpiresAt: "2026-09-12T10:00:00.000Z",
      staff
    });
    expect(result).not.toHaveProperty("accessToken");
  });

  it.each([429, 503])(
    "does not set a session cookie after a protected login failure (%i)",
    async (status) => {
      const auth = {
        login: vi.fn().mockRejectedValue(Object.assign(new Error("safe"), { status })),
        sessionCookieOptions: vi.fn()
      };
      const response = { cookie: vi.fn() } as unknown as Response;
      const controller = new AuthController(auth as unknown as AuthService, {} as ProfileService);

      await expect(
        controller.login(
          {
            email: "admin@example.test",
            password: "not-returned",
            rememberMe: false
          } as LoginDto,
          { ip: "203.0.113.20" } as Request,
          response
        )
      ).rejects.toMatchObject({ status });
      expect(response.cookie).not.toHaveBeenCalled();
    }
  );

  it("revokes the authenticated session before clearing its cookie", async () => {
    const cookieOptions = { httpOnly: true, path: "/api/v1", sameSite: "strict" as const };
    const auth = {
      revokeSession: vi.fn().mockResolvedValue(undefined),
      sessionCookieOptions: vi.fn().mockReturnValue(cookieOptions)
    };
    const response = { clearCookie: vi.fn() } as unknown as Response;
    const controller = new AuthController(auth as unknown as AuthService, {} as ProfileService);
    const request = {
      sessionExpiresAt: "2026-09-12T10:00:00.000Z",
      sessionJti: "session-a"
    } as unknown as Request;

    await expect(controller.logout(request, response)).resolves.toEqual({
      message: "Staff session ended."
    });
    expect(auth.revokeSession).toHaveBeenCalledWith(
      "session-a",
      Date.parse("2026-09-12T10:00:00.000Z")
    );
    expect(response.clearCookie).toHaveBeenCalledWith(ADMIN_SESSION_COOKIE, cookieOptions);
  });

  it("does not mark logout as a public route", () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, AuthController.prototype.logout)).not.toBe(true);
  });

  it("returns the server-verified expiry when restoring a tab", () => {
    const controller = new AuthController({} as AuthService, {} as ProfileService);
    const request = {
      sessionExpiresAt: "2026-09-12T10:00:00.000Z"
    } as unknown as Request;

    expect(controller.session(staff, request)).toEqual({
      sessionExpiresAt: "2026-09-12T10:00:00.000Z",
      staff
    });
  });

  it("passes the request source into password-reset protection", async () => {
    const auth = {
      createPasswordReset: vi.fn().mockResolvedValue({
        message: "If the email exists, password reset instructions will be prepared."
      })
    };
    const controller = new AuthController(auth as unknown as AuthService, {} as ProfileService);

    await controller.forgotPassword({ email: "admin@example.test" }, {
      ip: "203.0.113.20"
    } as Request);

    expect(auth.createPasswordReset).toHaveBeenCalledWith("admin@example.test", "203.0.113.20");
  });
});
