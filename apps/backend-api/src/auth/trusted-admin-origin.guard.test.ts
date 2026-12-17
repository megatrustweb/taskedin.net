import { describe, expect, it, vi } from "vitest";
import { TrustedAdminOriginGuard } from "./trusted-admin-origin.guard.js";
import { appEnvironmentSchema } from "../config/app-environment.js";

function context(input: { origin?: string; transport?: "bearer" | "cookie" }) {
  const request = {
    headers: { origin: input.origin },
    sessionTransport: input.transport
  };
  return {
    switchToHttp: () => ({ getRequest: () => request })
  } as never;
}

describe("TrustedAdminOriginGuard", () => {
  const config = {
    getOrThrow: vi.fn().mockReturnValue("https://admin.example.test")
  };
  const guard = new TrustedAdminOriginGuard(config as never);

  const localOrigin = "http://localhost:3001";
  function guardFor(mode: string, allow = "http://localhost:3000," + localOrigin) {
    const vars: Record<string, string> = {
      ADMIN_SITE_URL: "http://192.168.1.27:3001",
      APP_ENV: appEnvironmentSchema.parse(mode),
      CORS_ORIGINS: allow
    };
    return new TrustedAdminOriginGuard({ getOrThrow: (key: string) => vars[key] } as never);
  }
  it("accepts the explicitly allowed local admin when the configured host is on LAN", () => {
    expect(
      guardFor("local").canActivate(context({ origin: localOrigin, transport: "cookie" }))
    ).toBe(true);
  });
  it.each(["production", "staging", "test"])("keeps exact matching in %s", (mode) => {
    expect(() =>
      guardFor(mode).canActivate(context({ origin: localOrigin, transport: "cookie" }))
    ).toThrow("Trusted Admin origin required.");
  });
  it.each([
    "http://localhost:3000",
    "https://localhost:3001",
    "http://localhost:3001/",
    "http://other.invalid:3001",
    "null"
  ])("rejects %s even when listed for CORS", (origin) => {
    expect(() =>
      guardFor("local", origin).canActivate(context({ origin, transport: "cookie" }))
    ).toThrow("Trusted Admin origin required.");
  });
  it("rejects a loopback admin which is not allowlisted", () => {
    expect(() =>
      guardFor("local", "*").canActivate(context({ origin: localOrigin, transport: "cookie" }))
    ).toThrow("Trusted Admin origin required.");
  });

  it("accepts the exact configured origin for cookie logout", () => {
    expect(
      guard.canActivate(context({ origin: "https://admin.example.test", transport: "cookie" }))
    ).toBe(true);
  });

  it.each([undefined, "https://evil.example.test", "https://admin.example.test.evil.test"])(
    "rejects cookie logout origin %s",
    (origin) => {
      expect(() => guard.canActivate(context({ origin, transport: "cookie" }))).toThrow(
        "Trusted Admin origin required."
      );
    }
  );

  it("preserves authenticated Bearer clients without a browser Origin", () => {
    expect(guard.canActivate(context({ transport: "bearer" }))).toBe(true);
  });
});
