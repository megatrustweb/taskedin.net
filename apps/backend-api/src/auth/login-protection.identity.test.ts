import { describe, expect, it } from "vitest";
import {
  canonicalizeLoginIdentity,
  loginAccountKey,
  loginSourceKey
} from "./login-protection.identity.js";

const secret = "not-a-production-secret";

describe("login protection identities", () => {
  it("canonicalizes only account protection identity whitespace and casing", () => {
    expect(canonicalizeLoginIdentity("  Staff.User@Example.COM ")).toBe("staff.user@example.com");
  });

  it("maps account casing variants to one fixed non-reversible identifier", () => {
    const first = loginAccountKey(secret, "  Staff.User@Example.COM ");
    const second = loginAccountKey(secret, "staff.user@example.com");

    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/u);
    expect(first).not.toContain("staff.user");
    expect(first).not.toContain("example.com");
  });

  it("separates account and source domains even for identical input", () => {
    const account = loginAccountKey(secret, "same-value");
    const source = loginSourceKey(secret, "same-value");

    expect(account).not.toBe(source);
    expect(loginSourceKey(secret, "203.0.113.20")).toMatch(/^[a-f0-9]{64}$/u);
    expect(loginSourceKey(secret, "203.0.113.20")).not.toContain("203.0.113.20");
  });
});
