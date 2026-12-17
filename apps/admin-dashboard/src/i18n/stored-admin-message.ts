import type { AdminLocale } from "./admin-locale";
import { arMessages, enMessages, type AdminMessageKey } from "./messages/catalog";

const messageKeys = Object.keys(enMessages) as AdminMessageKey[];

export function resolveStoredAdminMessage(message: string, locale: AdminLocale): string {
  const matches = messageKeys.filter(
    (key) => enMessages[key] === message || arMessages[key] === message
  );
  if (!matches.length) return message;

  const translations = new Set(
    matches.map((key) => (locale === "ar" ? arMessages[key] : enMessages[key]))
  );
  return translations.size === 1 ? ([...translations][0] ?? message) : message;
}
