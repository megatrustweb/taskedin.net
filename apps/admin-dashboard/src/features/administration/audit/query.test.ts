import { describe, expect, it } from "vitest";

import { localDateBoundaryIso, parseAuditQuery, serializeAuditQuery } from "./query";

describe("Audit query state", () => {
  it("rejects invalid actor/detail IDs and dates while bounding free text", () => {
    expect(
      parseAuditQuery(
        new URLSearchParams(
          `actorId=nope&from=yesterday&page=0&pageSize=500&detail=${"x".repeat(200)}`
        )
      )
    ).toEqual({
      actorId: "",
      action: "",
      entityType: "",
      entityId: "",
      from: "",
      to: "",
      page: 1,
      pageSize: 20,
      detail: ""
    });
  });

  it("round-trips supported filters and detail dialog state", () => {
    const state = {
      actorId: "44444444-4444-4444-8444-444444444444",
      action: "role.update",
      entityType: "Role",
      entityId: "11111111-1111-4111-8111-111111111111",
      from: "2026-09-01",
      to: "2026-10-01",
      page: 3,
      pageSize: 100 as const,
      detail: "33333333-3333-4333-8333-333333333333"
    };
    expect(parseAuditQuery(new URLSearchParams(serializeAuditQuery(state)))).toEqual(state);
  });

  it("converts selected calendar dates to inclusive local-day ISO boundaries", () => {
    expect(localDateBoundaryIso("2026-09-01", "start")).toBe(
      new Date(2026, 8, 1, 0, 0, 0, 0).toISOString()
    );
    expect(localDateBoundaryIso("2026-09-01", "end")).toBe(
      new Date(2026, 8, 1, 23, 59, 59, 999).toISOString()
    );
    expect(localDateBoundaryIso("invalid", "start")).toBeUndefined();
  });
});
