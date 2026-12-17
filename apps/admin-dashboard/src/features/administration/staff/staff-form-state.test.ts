import { describe, expect, it } from "vitest";

import { buildStaffMutation, createStaffFormValues } from "./staff-form-state";

describe("Staff form state", () => {
  it("requires an explicit role choice for each new staff account", () => {
    const values = createStaffFormValues();
    expect(values.roleId).toBe("");
    expect(() =>
      buildStaffMutation({ ...values, displayName: "New editor", email: "new@example.test" }, null)
    ).toThrow();
  });

  it("normalizes a new account into the one-role create contract", () => {
    expect(
      buildStaffMutation(
        {
          displayName: "  Content   Editor ",
          email: "  EDITOR@Example.Test ",
          roleId: "11111111-1111-4111-8111-111111111111",
          temporaryPassword: "long-enough-temporary"
        },
        null
      )
    ).toEqual({
      displayName: "Content Editor",
      email: "editor@example.test",
      roleId: "11111111-1111-4111-8111-111111111111",
      temporaryPassword: "long-enough-temporary"
    });
  });

  it("builds versioned edits without accepting password replacement", () => {
    const existing = {
      id: "22222222-2222-4222-8222-222222222222",
      email: "editor@example.test",
      displayName: "Content Editor",
      status: "ACTIVE" as const,
      role: {
        id: "11111111-1111-4111-8111-111111111111",
        key: "content_editor",
        nameAr: "محرر المحتوى",
        nameEn: "Content Editor",
        isSystem: true
      },
      version: 4,
      lastLoginAt: null,
      createdAt: "2026-10-01T00:00:00.000Z",
      updatedAt: "2026-10-01T00:00:00.000Z"
    };

    expect(createStaffFormValues(existing)).toMatchObject({ roleId: existing.role.id });
    expect(buildStaffMutation(createStaffFormValues(existing), existing)).toEqual({
      displayName: existing.displayName,
      email: existing.email,
      roleId: existing.role.id,
      expectedVersion: 4
    });
  });
});
