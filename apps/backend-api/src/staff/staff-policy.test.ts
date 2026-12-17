import { ConflictException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  assertStaffLifecycleAction,
  assertStaffTransition,
  assertStaffVersion,
  normalizeStaffEmail
} from "./staff-policy.js";

describe("staff policy", () => {
  it("normalizes login identities", () => {
    expect(normalizeStaffEmail("  Editor@Example.TEST ")).toBe("editor@example.test");
  });

  it("allows only explicit lifecycle transitions and restores to Disabled", () => {
    expect(() => assertStaffTransition("ACTIVE", "DISABLED")).not.toThrow();
    expect(() => assertStaffTransition("DISABLED", "ARCHIVED")).not.toThrow();
    expect(() => assertStaffTransition("ARCHIVED", "DISABLED")).not.toThrow();
    expect(() => assertStaffTransition("ARCHIVED", "ACTIVE")).toThrow(ConflictException);
    expect(() => assertStaffLifecycleAction("ARCHIVED", "DISABLED", "disable")).toThrow(
      ConflictException
    );
    expect(() => assertStaffLifecycleAction("ACTIVE", "DISABLED", "restore")).toThrow(
      ConflictException
    );
  });

  it("uses the stable optimistic conflict code", () => {
    try {
      assertStaffVersion("staff-1", 1, 2);
    } catch (error) {
      expect(error).toMatchObject({
        response: expect.objectContaining({ code: "STAFF_VERSION_CONFLICT" })
      });
    }
  });
});
