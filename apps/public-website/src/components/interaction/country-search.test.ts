import { describe, expect, it } from "vitest";
import { countryOptions } from "../../lib/countries";
import {
  countryMatches,
  exactCountryMatch,
  indexCountries,
  nextCountryIndex
} from "./country-search";

describe("shared country search", () => {
  it.each(["ar", "en"] as const)(
    "commits only a complete ISO code or country name on blur in %s",
    (language) => {
      const index = indexCountries(countryOptions(language), language);
      const commit = (query: string) =>
        exactCountryMatch(countryMatches(index, query), query)?.code;
      expect(commit("Egypt")).toBe("EG");
      expect(commit("مِصْر")).toBe("EG");
      expect(commit(" eg ")).toBe("EG");
      for (const query of ["egy", " ", "!!!", "xx"]) expect(commit(query)).toBeUndefined();
    }
  );
  it.each(["ar", "en"] as const)("keeps the %s order and every supported ISO code", (language) => {
    const options = countryOptions(language);
    const index = indexCountries(options, language);
    expect(countryMatches(index, "  ").map(({ code }) => code)).toEqual(
      options.map(({ code }) => code)
    );
    for (const { code } of options)
      expect(countryMatches(index, code.toLowerCase())[0]?.code).toBe(code);
  });

  it.each(["ar", "en"] as const)(
    "accepts names in both scripts and returns only %s labels",
    (language) => {
      const options = countryOptions(language);
      const index = indexCountries(options, language);
      for (const [query, code] of [
        ["  مصر ", "EG"],
        ["مِصْر", "EG"],
        ["egy", "EG"],
        ["السعوديه", "SA"],
        ["الامارات", "AE"],
        ["emirates", "AE"],
        ["cote d ivoire", "CI"]
      ] as const) {
        const result = countryMatches(index, query);
        expect(result.find((item) => item.code === code)?.label).toEqual(
          options.find((item) => item.code === code)?.label
        );
      }
      expect(countryMatches(index, "no such country")).toEqual([]);
    }
  );

  it("navigates a filtered list without indexing a missing entry", () => {
    expect(nextCountryIndex(-1, "ArrowDown", 3)).toBe(0);
    expect(nextCountryIndex(-1, "ArrowUp", 3)).toBe(2);
    expect(nextCountryIndex(2, "ArrowDown", 3)).toBe(0);
    expect(nextCountryIndex(0, "ArrowUp", 3)).toBe(2);
    expect(nextCountryIndex(0, "End", 3)).toBe(2);
    expect(nextCountryIndex(2, "Home", 3)).toBe(0);
    expect(nextCountryIndex(0, "ArrowDown", 0)).toBe(-1);
  });
});
