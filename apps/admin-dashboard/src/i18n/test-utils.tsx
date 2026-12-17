import type { ReactNode } from "react";

import { type AdminLocale } from "./admin-locale";
import { AdminI18nContext, type AdminI18nContextValue } from "./admin-i18n-provider";
import { createAdminTranslator } from "./translator";

export function AdminI18nTestProvider({
  children,
  locale,
  onLocaleChange = () => undefined
}: Readonly<{
  children: ReactNode;
  locale: AdminLocale;
  onLocaleChange?: (locale: AdminLocale) => void;
}>) {
  const value: AdminI18nContextValue = {
    ...createAdminTranslator(locale),
    setLocale: onLocaleChange
  };
  return <AdminI18nContext.Provider value={value}>{children}</AdminI18nContext.Provider>;
}
