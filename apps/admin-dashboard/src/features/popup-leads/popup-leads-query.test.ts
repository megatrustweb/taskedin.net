import { describe, expect, it } from "vitest";

import { parsePopupLeadsQuery, serializePopupLeadsQuery } from "./popup-leads-query";

describe("popup leads query state", () => {
  it("sanitizes URL-owned filters and uses safe defaults", () => {
    expect(
      parsePopupLeadsQuery(
        new URLSearchParams(
          "status=OPEN&popupCampaignId=not-a-uuid&page=-1&pageSize=25&sort=email&direction=sideways&q=private"
        )
      )
    ).toEqual({
      status: "",
      popupCampaignId: "",
      page: 1,
      pageSize: 20,
      sort: "createdAt",
      direction: "desc"
    });
  });

  it("round-trips allowlisted non-PII state including the 200-row option", () => {
    const state = {
      status: "RESOLVED" as const,
      popupCampaignId: "11111111-1111-4111-8111-111111111111",
      page: 3,
      pageSize: 200 as const,
      sort: "updatedAt" as const,
      direction: "asc" as const
    };
    expect(parsePopupLeadsQuery(new URLSearchParams(serializePopupLeadsQuery(state)))).toEqual(
      state
    );
  });

  it("never serializes PII or arbitrary keys", () => {
    const query = serializePopupLeadsQuery({
      status: "NEW",
      popupCampaignId: "",
      page: 1,
      pageSize: 10,
      sort: "createdAt",
      direction: "desc"
    });
    expect(query).not.toMatch(/q=|name|email|phone|Ada|example/i);
  });
});
