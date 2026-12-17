import { describe, expect, it } from "vitest";

import { buildPasswordMutation, buildProfileMutation } from "./profile-form-state";

describe("Profile form state", () => {
  it("normalizes the display name and keeps the optimistic version", () => {
    expect(buildProfileMutation("  Admin   User ", 4)).toEqual({
      displayName: "Admin User",
      expectedVersion: 4
    });
  });

  it("rejects short, mismatched, and reused passwords before sending", () => {
    expect(() =>
      buildPasswordMutation({
        currentPassword: "current-password",
        newPassword: "short",
        confirmPassword: "short"
      })
    ).toThrow();
    expect(() =>
      buildPasswordMutation({
        currentPassword: "current-password",
        newPassword: "new-password-123",
        confirmPassword: "different-password"
      })
    ).toThrow();
    expect(() =>
      buildPasswordMutation({
        currentPassword: "current-password",
        newPassword: "current-password",
        confirmPassword: "current-password"
      })
    ).toThrow();
  });

  it("returns only the server-owned password mutation fields", () => {
    expect(
      buildPasswordMutation({
        currentPassword: "current-password",
        newPassword: "new-password-123",
        confirmPassword: "new-password-123"
      })
    ).toEqual({ currentPassword: "current-password", newPassword: "new-password-123" });
  });
});
