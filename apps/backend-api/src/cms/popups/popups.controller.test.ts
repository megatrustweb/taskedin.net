import "reflect-metadata";

import { PERMISSIONS_KEY } from "../../common/decorators/permissions.decorator.js";
import { describe, expect, it } from "vitest";

import { PopupsController } from "./popups.controller.js";

function permissions(method: keyof PopupsController): string[] {
  return Reflect.getMetadata(PERMISSIONS_KEY, PopupsController.prototype[method]) ?? [];
}

describe("PopupsController permissions", () => {
  it.each(["list", "get", "checkTargetConflicts", "listTypes"] as const)(
    "requires popups.read for %s",
    (method) => {
      expect(permissions(method)).toEqual(["popups.read"]);
    }
  );

  it.each([
    "create",
    "update",
    "updateTypeDefaults",
    "duplicate",
    "deactivate",
    "archive",
    "resetDismissal",
    "remove"
  ] as const)("requires popups.write for %s", (method) =>
    expect(permissions(method)).toEqual(["popups.write"])
  );

  it("reserves activation for publishers", () => {
    expect(permissions("activate")).toEqual(["popups.publish"]);
  });
});
