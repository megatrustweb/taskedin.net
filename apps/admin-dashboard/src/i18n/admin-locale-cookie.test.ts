import { describe, expect, it } from "vitest";

import { serializeAdminLocaleCookie } from "./admin-locale-cookie";

describe("Admin locale cookie", () => {
  it("serializes a one-year strict non-sensitive preference", () => {
    expect(serializeAdminLocaleCookie("ar", { secure: false })).toBe(
      "taskedin_admin_locale=ar; Path=/; SameSite=Strict; Max-Age=31536000"
    );
  });

  it("adds Secure only for HTTPS delivery", () => {
    expect(serializeAdminLocaleCookie("en", { secure: true })).toBe(
      "taskedin_admin_locale=en; Path=/; SameSite=Strict; Max-Age=31536000; Secure"
    );
    expect(serializeAdminLocaleCookie("en", { secure: false })).not.toContain("Secure");
    expect(serializeAdminLocaleCookie("en", { secure: true })).not.toContain("HttpOnly");
  });
});
