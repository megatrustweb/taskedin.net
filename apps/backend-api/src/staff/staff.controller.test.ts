import { describe, expect, it } from "vitest";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { StaffController } from "./staff.controller.js";

function permissions(method: keyof StaffController) {
  return Reflect.getMetadata(PERMISSIONS_KEY, StaffController.prototype[method]);
}

describe("StaffController", () => {
  it("uses read access for staff reads and filter options, and write access for every mutation", () => {
    expect(permissions("remove")).toEqual(["staff.read", "staff.write", "staff.delete"]);
    expect(permissions("list")).toEqual(["staff.read"]);
    expect(permissions("get")).toEqual(["staff.read"]);
    expect(permissions("roleOptions")).toEqual(["staff.read"]);
    for (const method of ["create", "update", "enable", "disable", "archive", "restore"] as const) {
      expect(permissions(method)).toEqual(["staff.write"]);
    }
  });
});
