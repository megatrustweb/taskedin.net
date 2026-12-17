export const adminLocales = ["en", "ar"] as const;

export type AdminLocale = (typeof adminLocales)[number];
export type AdminDirection = "ltr" | "rtl";
export type AdminIntlLocale = "en-GB" | "ar-EG";

export const ADMIN_LOCALE_COOKIE = "taskedin_admin_locale";
export const ADMIN_LOCALE_COOKIE_MAX_AGE = 31_536_000;
export const defaultAdminLocale: AdminLocale = "en";

export function isAdminLocale(value: unknown): value is AdminLocale {
  return typeof value === "string" && adminLocales.includes(value as AdminLocale);
}

export function resolveAdminLocale(value: unknown): AdminLocale {
  return isAdminLocale(value) ? value : defaultAdminLocale;
}

export function getAdminDirection(locale: AdminLocale): AdminDirection {
  return locale === "ar" ? "rtl" : "ltr";
}

export function getAdminIntlLocale(locale: AdminLocale): AdminIntlLocale {
  return locale === "ar" ? "ar-EG" : "en-GB";
}
