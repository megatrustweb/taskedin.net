import {
  isoCountryCodes,
  type IsoCountryCode
} from "@taskedin/shared-types-validation/iso-country-values";

export interface CountryOption {
  code: IsoCountryCode;
  label: string;
}

export function countryOptions(language: "ar" | "en"): CountryOption[] {
  const displayNames = new Intl.DisplayNames([language], { type: "region" });
  return isoCountryCodes
    .map((code) => ({ code, label: displayNames.of(code) || code }))
    .sort((left, right) => left.label.localeCompare(right.label, language));
}
