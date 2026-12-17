import { describe, expect, it } from "vitest";
import { hasRequiredPermissions } from "./permission-utils.js";

describe("hasRequiredPermissions", () => {
  it("allows when every required permission is granted", () => {
    expect(hasRequiredPermissions(["pages.read", "pages.write"], ["pages.read"])).toBe(true);
  });

  it("denies when a required permission is missing", () => {
    expect(hasRequiredPermissions(["pages.read"], ["pages.read", "staff.write"])).toBe(false);
  });
});
