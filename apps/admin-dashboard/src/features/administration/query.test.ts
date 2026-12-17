import { describe, expect, it } from "vitest";

import { parseStaffQuery, serializeStaffQuery } from "./query";

describe("Staff Administration query state", () => {
  it("coerces untrusted URL values to bounded defaults", () => {
    expect(
      parseStaffQuery(
        new URLSearchParams(
          "status=UNKNOWN&roleId=nope&roleKind=OTHER&lastLogin=maybe&page=-5&pageSize=200&sortBy=password&sortDirection=sideways&dialog=remove&id=nope"
        )
      )
    ).toEqual({
      search: "",
      status: "",
      roleId: "",
      roleKind: "",
      lastLogin: "",
      createdFrom: "",
      createdTo: "",
      sortBy: "createdAt",
      sortDirection: "desc",
      page: 1,
      pageSize: 20,
      dialog: "",
      id: ""
    });
  });

  it("round-trips allowlisted filters and canonical edit-dialog state", () => {
    const state = {
      search: "editor@example.test",
      status: "DISABLED" as const,
      roleId: "11111111-1111-4111-8111-111111111111",
      roleKind: "CUSTOM" as const,
      lastLogin: "NEVER_LOGGED_IN" as const,
      createdFrom: "2026-09-01",
      createdTo: "2026-10-01",
      sortBy: "displayName" as const,
      sortDirection: "asc" as const,
      page: 3,
      pageSize: 50 as const,
      dialog: "edit" as const,
      id: "22222222-2222-4222-8222-222222222222"
    };

    expect(parseStaffQuery(new URLSearchParams(serializeStaffQuery(state)))).toEqual(state);
  });

  it("drops an id unless the edit dialog is valid", () => {
    expect(
      parseStaffQuery(new URLSearchParams("dialog=create&id=22222222-2222-4222-8222-222222222222"))
    ).toMatchObject({ dialog: "create", id: "" });
  });

  it("rejects edit-dialog state when the staff id is missing or invalid", () => {
    expect(parseStaffQuery(new URLSearchParams("dialog=edit"))).toMatchObject({
      dialog: "",
      id: ""
    });
    expect(parseStaffQuery(new URLSearchParams("dialog=edit&id=not-a-staff-id"))).toMatchObject({
      dialog: "",
      id: ""
    });
  });
});
