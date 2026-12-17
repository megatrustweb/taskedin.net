import { describe, expect, it } from "vitest";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { AuditController } from "./audit.controller.js";

describe("AuditController", () => {
  it("requires audit.read for list and detail", () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, AuditController.prototype.list)).toEqual([
      "audit.read"
    ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, AuditController.prototype.get)).toEqual([
      "audit.read"
    ]);
  });
});
