import { describe, expect, it } from "vitest";

import {
  buildRoleMutation,
  permissionRemovalImpact,
  removedRolePermissions,
  toggleRolePermission
} from "./role-form-state";

describe("Role form state", () => {
  it("adds required read dependencies when manage access is selected", () => {
    expect(toggleRolePermission([], "roles.write", true)).toEqual(["roles.read", "roles.write"]);
  });

  it("removes dependent manage access when its required read access is removed", () => {
    expect(
      toggleRolePermission(["roles.read", "roles.write", "audit.read"], "roles.read", false)
    ).toEqual(["audit.read"]);
  });

  it("reports every dependent permission before a cascading removal", () => {
    expect(
      permissionRemovalImpact(
        ["roles.read", "roles.write", "staff.read", "staff.write"],
        "staff.read"
      )
    ).toEqual({
      next: ["roles.read", "roles.write"],
      removed: ["staff.read", "staff.write"]
    });
  });

  it("reports permission revocations for assigned-role save confirmation", () => {
    expect(
      removedRolePermissions(
        ["roles.read", "roles.write", "audit.read"],
        ["roles.read", "audit.read"]
      )
    ).toEqual(["roles.write"]);
  });

  it("builds normalized create inheritance and optimistic update payloads", () => {
    expect(
      buildRoleMutation(
        {
          nameAr: "  مراجع المحتوى ",
          nameEn: " Content Reviewer ",
          description: " ",
          sourceRoleId: "11111111-1111-4111-8111-111111111111",
          permissionKeys: ["roles.read"]
        },
        null
      )
    ).toEqual({
      nameAr: "مراجع المحتوى",
      nameEn: "Content Reviewer",
      description: null,
      sourceRoleId: "11111111-1111-4111-8111-111111111111",
      permissionKeys: ["roles.read"]
    });
    expect(
      buildRoleMutation(
        {
          nameAr: "مراجع المحتوى",
          nameEn: "Content Reviewer",
          description: "Reviews content",
          sourceRoleId: "",
          permissionKeys: ["roles.read"]
        },
        { version: 7 }
      )
    ).toMatchObject({ expectedVersion: 7, description: "Reviews content" });
  });
});
