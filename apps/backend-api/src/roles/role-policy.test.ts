import { BadRequestException, ConflictException } from "@nestjs/common";
import { permissionCatalogue } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";
import {
  assertExpectedRoleVersion,
  assertPermissionSelection,
  assertRolePermissionMutation,
  buildCustomRoleKey,
  normalizeRoleText
} from "./role-policy.js";

function responseCode(error: unknown) {
  return (error as BadRequestException).getResponse() as { code?: string };
}

describe("role policy", () => {
  it("normalizes surrounding and repeated whitespace", () => {
    expect(normalizeRoleText("  Content   Manager \n Team ")).toBe("Content Manager Team");
  });

  it("generates immutable-looking custom keys with a collision suffix", () => {
    expect(buildCustomRoleKey(" Content Publishing Manager ")).toMatch(
      /^content_publishing_manager_[a-f0-9]{8}$/
    );
  });

  it("rejects unknown and dependency-incomplete selections with stable codes", () => {
    try {
      assertPermissionSelection(["unknown.read"]);
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect(responseCode(error)).toMatchObject({ code: "PERMISSION_UNKNOWN" });
    }
    try {
      assertPermissionSelection(["pages.write"]);
    } catch (error) {
      expect(responseCode(error)).toMatchObject({ code: "PERMISSION_DEPENDENCY_INVALID" });
    }
  });

  it("locks Super Admin to the complete active catalogue but allows Content Editor edits", () => {
    expect(() => assertRolePermissionMutation("content_editor", ["pages.read"])).not.toThrow();
    expect(() => assertRolePermissionMutation("super_admin", ["pages.read"])).toThrow(
      ConflictException
    );
    expect(() =>
      assertRolePermissionMutation(
        "super_admin",
        permissionCatalogue.map(({ key }) => key)
      )
    ).not.toThrow();
  });

  it("reports optimistic conflicts with the role error code", () => {
    try {
      assertExpectedRoleVersion("role-1", 2, 3);
    } catch (error) {
      expect(responseCode(error)).toMatchObject({
        code: "ROLE_VERSION_CONFLICT",
        entityId: "role-1",
        expectedVersion: 2
      });
    }
  });
});
