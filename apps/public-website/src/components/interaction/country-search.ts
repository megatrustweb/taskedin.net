import type { CountryOption } from "../../lib/countries";
import type { SupportedLanguage } from "../../lib/types";

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .toLowerCase();
}

export function indexCountries(options: readonly CountryOption[], language: SupportedLanguage) {
  const alternate = new Intl.DisplayNames([language === "ar" ? "en" : "ar"], { type: "region" });
  return options.map((option) => ({
    ...option,
    names: [normalize(option.label), normalize(alternate.of(option.code) ?? "")]
  }));
}

export function countryMatches(index: ReturnType<typeof indexCountries>, query: string) {
  const term = normalize(query);
  if (!term) return query.trim() ? [] : index;
  const code = term.toUpperCase();
  const exact = index.find((option) => option.code === code);
  const matches = index.filter(
    (option) => option !== exact && option.names.some((name) => name.includes(term))
  );
  return exact ? [exact, ...matches] : matches;
}

// Blur may commit a full name in either script or an exact ISO code, never a partial match.
export function exactCountryMatch(matches: ReturnType<typeof indexCountries>, query: string) {
  const term = normalize(query);
  if (!term) return undefined;
  return (
    matches.find((option) => option.code === term.toUpperCase()) ??
    matches.find((option) => option.names.includes(term))
  );
}

export function nextCountryIndex(
  current: number,
  key: "ArrowDown" | "ArrowUp" | "Home" | "End",
  count: number
) {
  if (!count) return -1;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowDown") return (current + 1) % count;
  return current <= 0 ? count - 1 : current - 1;
}
