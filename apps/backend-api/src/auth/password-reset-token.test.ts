import { describe, expect, it } from "vitest";
import { createPasswordResetToken, digestPasswordResetToken } from "./password-reset-token.js";

const secret = "a-password-reset-secret-with-at-least-32-characters";

describe("password reset token digests", () => {
  it("creates an opaque token with a deterministic versioned exact-lookup digest", () => {
    const created = createPasswordResetToken(secret);

    expect(created.token).toMatch(/^[a-f0-9]{64}$/u);
    expect(created.tokenHash).toBe(digestPasswordResetToken(created.token, secret));
    expect(created.tokenHash).toMatch(/^v1:[a-f0-9]{64}$/u);
    expect(created.tokenHash).not.toContain(created.token);
  });

  it("binds the digest to the dedicated secret", () => {
    const token = "ab".repeat(32);
    expect(digestPasswordResetToken(token, secret)).not.toBe(
      digestPasswordResetToken(token, `${secret}-different`)
    );
  });

  it("rejects a weak reset-token secret", () => {
    expect(() => digestPasswordResetToken("token", "too-short")).toThrow(
      "PASSWORD_RESET_TOKEN_SECRET"
    );
  });
});
