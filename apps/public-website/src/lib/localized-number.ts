import type { SupportedLanguage } from "./types";

const bidiControlPattern = /[\u061c\u200e\u200f\u2066-\u2069]/gu;
const decimalDigitPattern = /[0-9\u0660-\u0669\u06f0-\u06f9]/gu;
const formatterCache = new Map<string, Intl.NumberFormat>();
const MAX_FORMATTERS = 32;

function digitValue(character: string) {
  const codePoint = character.codePointAt(0) ?? 0;
  if (codePoint >= 0x30 && codePoint <= 0x39) return codePoint - 0x30;
  if (codePoint >= 0x660 && codePoint <= 0x669) return codePoint - 0x660;
  if (codePoint >= 0x6f0 && codePoint <= 0x6f9) return codePoint - 0x6f0;
  return 0;
}

export function localizeNumericText(value: string, language: SupportedLanguage) {
  const digits = language === "ar" ? "٠١٢٣٤٥٦٧٨٩" : "0123456789";
  return value
    .replace(bidiControlPattern, "")
    .replace(decimalDigitPattern, (character) => digits[digitValue(character)] ?? character)
    .replaceAll("\u066c", ",")
    .replaceAll("\u060c", ",")
    .replaceAll("\u066b", ".")
    .replaceAll("\u066a", "%");
}

export function localizedNumberFormatter(
  language: SupportedLanguage,
  options: Intl.NumberFormatOptions = {}
) {
  const key = JSON.stringify([
    language,
    Object.entries(options)
      .filter(([, value]) => value !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  ]);
  const cached = formatterCache.get(key);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat(
    language === "ar" ? "ar-EG-u-nu-arab" : "en-US-u-nu-latn",
    {
      ...options
    }
  );
  if (formatterCache.size >= MAX_FORMATTERS)
    formatterCache.delete(formatterCache.keys().next().value!);
  formatterCache.set(key, formatter);
  return formatter;
}

export function formatLocalizedNumber(
  value: number,
  language: SupportedLanguage,
  options: Intl.NumberFormatOptions = {}
) {
  return localizeNumericText(localizedNumberFormatter(language, options).format(value), language);
}
