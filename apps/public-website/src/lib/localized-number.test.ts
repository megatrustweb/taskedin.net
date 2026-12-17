import { describe, expect, it } from "vitest";

import {
  formatLocalizedNumber,
  localizeNumericText,
  localizedNumberFormatter
} from "./localized-number";

describe("localized number formatting", () => {
  it("reuses equivalent locale/options while keeping different formats independent", () => {
    const first = localizedNumberFormatter("ar", { maximumFractionDigits: 2, style: "decimal" });
    expect(localizedNumberFormatter("ar", { style: "decimal", maximumFractionDigits: 2 })).toBe(
      first
    );
    expect(localizedNumberFormatter("en", { style: "decimal", maximumFractionDigits: 2 })).not.toBe(
      first
    );
    expect(localizedNumberFormatter("ar", { style: "percent", maximumFractionDigits: 2 })).not.toBe(
      first
    );
    expect(first.format(12.5)).toBe(
      new Intl.NumberFormat("ar-EG-u-nu-arab", {
        maximumFractionDigits: 2,
        style: "decimal"
      }).format(12.5)
    );
  });
  it("bounds formatter retention and preserves native validation", () => {
    const first = localizedNumberFormatter("en", {
      minimumIntegerDigits: 1,
      minimumFractionDigits: 0
    });
    for (let n = 1; n <= 40; n++)
      localizedNumberFormatter("en", {
        minimumIntegerDigits: (n % 21) + 1,
        minimumFractionDigits: Math.floor(n / 21)
      });
    expect(
      localizedNumberFormatter("en", { minimumIntegerDigits: 1, minimumFractionDigits: 0 })
    ).not.toBe(first);
    expect(() =>
      localizedNumberFormatter("en", { minimumFractionDigits: 4, maximumFractionDigits: 2 })
    ).toThrow(RangeError);
  });
  it("keeps Arabic numeric runs in reading order with familiar baseline punctuation", () => {
    expect(formatLocalizedNumber(1_119, "ar")).toBe("١,١١٩");
    expect(formatLocalizedNumber(13_430, "ar")).toBe("١٣,٤٣٠");
    expect(localizeNumericText("+12% / 1،119", "ar")).toBe("+١٢% / ١,١١٩");
  });

  it("normalizes Intl bidi controls and Arabic separator glyphs", () => {
    expect(localizeNumericText("\u200f١٬١١٩\u00a0E£", "ar")).toBe("١,١١٩\u00a0E£");
    expect(localizeNumericText("١٬١١٩٫٥", "en")).toBe("1,119.5");
  });

  it("preserves English formatting while normalizing non-Latin input digits", () => {
    expect(formatLocalizedNumber(1_119, "en")).toBe("1,119");
    expect(localizeNumericText("٢٠٢٦ / ١٢", "en")).toBe("2026 / 12");
  });
});
