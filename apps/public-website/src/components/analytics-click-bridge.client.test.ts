import { describe, expect, it } from "vitest";

import { parseAnalyticsParams } from "./analytics-click-bridge.client";

describe("parseAnalyticsParams", () => {
  it("accepts serialized analytics primitives", () => {
    expect(parseAnalyticsParams('{"placement":"hero","index":1,"active":true}')).toEqual({
      active: true,
      index: 1,
      placement: "hero"
    });
  });

  it.each([undefined, "", "not-json", "[]", '{"nested":{"value":1}}'])(
    "rejects invalid analytics metadata: %s",
    (value) => {
      expect(parseAnalyticsParams(value)).toEqual({});
    }
  );
});
