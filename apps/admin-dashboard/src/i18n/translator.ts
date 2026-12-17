import {
  getAdminDirection,
  getAdminIntlLocale,
  type AdminDirection,
  type AdminLocale
} from "./admin-locale";
import { formatAdminDate, formatAdminList, formatAdminNumber } from "./formatters";
import {
  adminMessageCatalogues,
  enMessages,
  type AdminMessageKey,
  type AdminMessageValues,
  type AdminPluralCategory,
  type AdminPluralKey
} from "./messages/catalog";

export interface AdminTranslator {
  readonly locale: AdminLocale;
  readonly direction: AdminDirection;
  t(key: AdminMessageKey, values?: AdminMessageValues): string;
  plural(key: AdminPluralKey, count: number, values?: AdminMessageValues): string;
  number(value: number, options?: Intl.NumberFormatOptions): string;
  date(value: Date | string | number, options?: Intl.DateTimeFormatOptions): string;
  list(values: readonly string[], options?: Intl.ListFormatOptions): string;
}

function interpolate(message: string, values?: AdminMessageValues) {
  if (!values) return message;
  return message.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (placeholder, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : placeholder
  );
}

function readMessage(locale: AdminLocale, key: AdminMessageKey) {
  const catalogue = adminMessageCatalogues[locale] as Partial<Record<AdminMessageKey, string>>;
  return catalogue[key] ?? enMessages[key];
}

function missingMessage(key: AdminMessageKey) {
  return process.env.NODE_ENV === "production" ? enMessages["common.errors.unknown"] : String(key);
}

export function createAdminTranslator(locale: AdminLocale): AdminTranslator {
  const t = (key: AdminMessageKey, values?: AdminMessageValues) => {
    const message = readMessage(locale, key);
    return message ? interpolate(message, values) : missingMessage(key);
  };

  return {
    locale,
    direction: getAdminDirection(locale),
    t,
    plural(key, count, values) {
      const category = new Intl.PluralRules(getAdminIntlLocale(locale)).select(
        count
      ) as AdminPluralCategory;
      const messageKey = `${key}.${category}` as AdminMessageKey;
      return t(messageKey, {
        ...values,
        count: formatAdminNumber(locale, count)
      });
    },
    number: (value, options) => formatAdminNumber(locale, value, options),
    date: (value, options) => formatAdminDate(locale, value, options),
    list: (values, options) => formatAdminList(locale, values, options)
  };
}
