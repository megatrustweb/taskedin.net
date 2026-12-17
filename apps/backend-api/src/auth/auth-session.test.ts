import { describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_COOKIE_PATH,
  buildAdminSessionCookieOptions,
  readCookieValue
} from "./auth-session.js";

describe("Admin auth session cookies", () => {
  it("keeps browser-session authentication HttpOnly and non-persistent", () => {
    expect(
      buildAdminSessionCookieOptions({
        nodeEnv: "development",
        rememberMe: false,
        rememberMeDays: 30
      })
    ).toEqual({
      httpOnly: true,
      maxAge: undefined,
      path: ADMIN_SESSION_COOKIE_PATH,
      sameSite: "strict",
      secure: false
    });
  });

  it("persists remembered authentication for exactly 30 days", () => {
    expect(
      buildAdminSessionCookieOptions({
        nodeEnv: "production",
        rememberMe: true,
        rememberMeDays: 30
      })
    ).toMatchObject({
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: "strict",
      secure: true
    });
  });

  it("reads the Admin session from a request cookie header", () => {
    expect(
      readCookieValue(
        `theme=light; ${ADMIN_SESSION_COOKIE}=signed%20token; locale=en`,
        ADMIN_SESSION_COOKIE
      )
    ).toBe("signed token");
    expect(readCookieValue("theme=light", ADMIN_SESSION_COOKIE)).toBeNull();
  });
});
