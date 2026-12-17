import { describe, expect, it } from "vitest";

import { parsePopupsQuery, serializePopupsQuery } from "./popups-query";

describe("popup list query state", () => {
  it("sanitizes every URL-owned filter and paging field", () => {
    expect(
      parsePopupsQuery(
        new URLSearchParams(
          "q=%20launch%20&status=PAUSED&targetMode=SOME&page=-2&pageSize=25&sort=secret&direction=sideways"
        )
      )
    ).toEqual({
      q: "launch",
      status: "",
      targetMode: "",
      page: 1,
      pageSize: 20,
      sort: "updatedAt",
      direction: "desc"
    });
  });

  it("round-trips allowlisted values and preserves the 200-row option", () => {
    const state = parsePopupsQuery(
      new URLSearchParams(
        "q=offer&status=ACTIVE&targetMode=SELECTED_PAGES&page=3&pageSize=200&sort=priority&direction=asc"
      )
    );
    expect(parsePopupsQuery(new URLSearchParams(serializePopupsQuery(state)))).toEqual(state);
  });
});
