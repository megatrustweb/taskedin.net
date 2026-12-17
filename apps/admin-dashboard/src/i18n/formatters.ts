import { getAdminIntlLocale, type AdminLocale } from "./admin-locale";
import { adminMessageCatalogues } from "./messages/catalog";

function unavailable(locale: AdminLocale) {
  return adminMessageCatalogues[locale]["common.values.unavailable"];
}

export function formatAdminNumber(
  locale: AdminLocale,
  value: number,
  options?: Intl.NumberFormatOptions
) {
  if (!Number.isFinite(value)) return unavailable(locale);
  return new Intl.NumberFormat(getAdminIntlLocale(locale), options).format(value);
}

export function formatAdminDate(
  locale: AdminLocale,
  value: Date | string | number,
  options?: Intl.DateTimeFormatOptions
) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return unavailable(locale);
  return new Intl.DateTimeFormat(getAdminIntlLocale(locale), options).format(date);
}

export function formatAdminList(
  locale: AdminLocale,
  values: readonly string[],
  options?: Intl.ListFormatOptions
) {
  return new Intl.ListFormat(getAdminIntlLocale(locale), options).format(values);
}
