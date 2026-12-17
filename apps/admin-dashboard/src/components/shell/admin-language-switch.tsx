"use client";

import { Languages } from "lucide-react";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { GlobalTooltip } from "../global-tooltip";

export function AdminLanguageSwitch() {
  const { locale, setLocale, t } = useAdminI18n();
  const destination = locale === "en" ? "ar" : "en";
  const label = t(
    destination === "ar" ? "shell.language.switchToArabic" : "shell.language.switchToEnglish"
  );

  return (
    <GlobalTooltip content={label}>
      <button
        aria-label={label}
        className="admin-language-switch"
        onClick={() => setLocale(destination)}
        type="button"
      >
        <Languages aria-hidden="true" size={18} />
        <span aria-hidden="true" className="admin-language-switch-code">
          {destination.toUpperCase()}
        </span>
      </button>
    </GlobalTooltip>
  );
}
