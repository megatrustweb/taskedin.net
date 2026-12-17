import { describe, expect, it } from "vitest";

import { parseRolesQuery, serializeRolesQuery } from "./query";

describe("Roles query state", () => {
  it("bounds untrusted filters, pagination, and dialog identifiers", () => {
    expect(
      parseRolesQuery(
        new URLSearchParams(
          "kind=BUILTIN&assignment=ALL&module=root&page=-1&pageSize=500&dialog=edit&id=nope"
        )
      )
    ).toEqual({
      search: "",
      kind: "",
      assignment: "",
      module: "",
      page: 1,
      pageSize: 20,
      dialog: "",
      id: ""
    });
  });

  it("round-trips a canonical edit state and accepts delete state only with a UUID", () => {
    const state = {
      search: "reviewer",
      kind: "CUSTOM" as const,
      assignment: "ASSIGNED" as const,
      module: "administration" as const,
      page: 2,
      pageSize: 50 as const,
      dialog: "delete" as const,
      id: "11111111-1111-4111-8111-111111111111"
    };
    expect(parseRolesQuery(new URLSearchParams(serializeRolesQuery(state)))).toEqual(state);
  });

  it("round-trips a read-only role detail state", () => {
    const state = {
      search: "",
      kind: "" as const,
      assignment: "" as const,
      module: "" as const,
      page: 1,
      pageSize: 20 as const,
      dialog: "view" as const,
      id: "11111111-1111-4111-8111-111111111111"
    };
    expect(parseRolesQuery(new URLSearchParams(serializeRolesQuery(state)))).toEqual(state);
  });
});
