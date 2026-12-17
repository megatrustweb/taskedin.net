import { cookies } from "next/headers";

import { ADMIN_LOCALE_COOKIE, resolveAdminLocale, type AdminLocale } from "./admin-locale";
import { createAdminTranslator } from "./translator";

export interface AdminLocaleCookieStore {
  get(name: string): { value: string } | undefined;
}

export function readAdminLocaleFromCookieStore(store: AdminLocaleCookieStore): AdminLocale {
  return resolveAdminLocale(store.get(ADMIN_LOCALE_COOKIE)?.value);
}

export async function readAdminLocale() {
  return readAdminLocaleFromCookieStore(await cookies());
}

export function getAdminMetadata(locale: AdminLocale) {
  const translator = createAdminTranslator(locale);
  return {
    title: translator.t("shell.metadata.title"),
    description: translator.t("shell.metadata.description")
  };
}
