import { describe, expect, it } from "vitest";

import { countryOptions } from "./countries";

describe("countryOptions", () => {
  it("builds localized, complete, unique ISO country options", () => {
    const english = countryOptions("en");
    const arabic = countryOptions("ar");

    expect(english).toHaveLength(249);
    expect(arabic).toHaveLength(249);
    expect(new Set(english.map((option) => option.code)).size).toBe(249);
    expect(english.find((option) => option.code === "EG")?.label).toMatch(/Egypt/i);
    expect(arabic.find((option) => option.code === "EG")?.label).not.toBe("EG");
  });
});
