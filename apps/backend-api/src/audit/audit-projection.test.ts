import { describe, expect, it } from "vitest";
import { projectAuditMetadata } from "./audit-projection.js";

describe("audit metadata projection", () => {
  it("publishes known Odoo codes only, including for simulated failures", () => {
    const action = "odoo.simulation_outcome";
    expect(
      projectAuditMetadata(action, { errorCode: "ODOO_REJECTED", needsReview: false })
    ).toEqual({ errorCode: "ODOO_REJECTED", needsReview: false });
    expect(
      projectAuditMetadata(action, { errorCode: "ODOO_UNRECOGNIZED", body: "private" })
    ).toEqual({});
  });

  it("keeps allowlisted role deltas and removes private or unknown values", () => {
    expect(
      projectAuditMetadata("role.update", {
        expectedVersion: 2,
        finalVersion: 3,
        addedPermissionKeys: ["pages.read"],
        email: "private@example.test",
        passwordHash: "secret",
        token: "secret",
        unknown: "value"
      })
    ).toEqual({ expectedVersion: 2, finalVersion: 3, addedPermissionKeys: ["pages.read"] });
  });

  it("returns an empty projection for unknown actions", () => {
    expect(projectAuditMetadata("unknown.action", { expectedVersion: 2 })).toEqual({});
  });
});
