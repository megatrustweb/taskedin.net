import { describe, expect, it } from "vitest";

import { formatAdminDate, formatAdminList, formatAdminNumber } from "./formatters";

describe("Admin locale formatters", () => {
  it("formats numbers with the approved locale", () => {
    expect(formatAdminNumber("ar", 1234)).toBe("١٬٢٣٤");
    expect(formatAdminNumber("en", 1234)).toBe("1,234");
  });

  it("formats dates with explicit caller-owned timezone semantics", () => {
    const options = { dateStyle: "medium", timeZone: "UTC" } as const;
    expect(formatAdminDate("ar", "2026-09-29T00:00:00.000Z", options)).toBe(
      "٢٩\u200f/٠٩\u200f/٢٠٢٦"
    );
    expect(formatAdminDate("en", "2026-09-29T00:00:00.000Z", options)).toBe("29 Sept 2026");
  });

  it("formats conjunction lists in each locale", () => {
    expect(formatAdminList("ar", ["أ", "ب", "ج"])).toBe("أ وب وج");
    expect(formatAdminList("en", ["A", "B", "C"])).toBe("A, B and C");
  });

  it("returns a localized unavailable value for invalid dates", () => {
    expect(formatAdminDate("ar", "not-a-date")).toBe("غير متاح");
    expect(formatAdminDate("en", "not-a-date")).toBe("Unavailable");
  });
});
