import { ADMIN_LOCALE_COOKIE, ADMIN_LOCALE_COOKIE_MAX_AGE, type AdminLocale } from "./admin-locale";

export function serializeAdminLocaleCookie(
  locale: AdminLocale,
  { secure }: Readonly<{ secure: boolean }>
) {
  return [
    `${ADMIN_LOCALE_COOKIE}=${locale}`,
    "Path=/",
    "SameSite=Strict",
    `Max-Age=${ADMIN_LOCALE_COOKIE_MAX_AGE}`,
    ...(secure ? ["Secure"] : [])
  ].join("; ");
}
