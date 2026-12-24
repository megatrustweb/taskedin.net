"use client";

import { resolvePublicTheme, type PublicHeaderConfig } from "@taskedin/shared-types-validation";
import { LocalizedField } from "../../../components/localized-field";
import { useBranding } from "../../../components/shell/branding-context";
import { ColorInput } from "../../../components/widgets/background/color-input";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import styles from "./header-controls.module.css";

type Props = {
  header: PublicHeaderConfig;
  language: "ar" | "en";
  setLanguage: (language: "ar" | "en") => void;
  disabled: boolean;
  onChange: (value: PublicHeaderConfig) => void;
};

export function HeaderSettings({
  header,
  language,
  setLanguage,
  disabled,
  onChange
}: Readonly<Props>) {
  const { t } = useAdminI18n();
  const colors = resolvePublicTheme(useBranding()?.themeConfig).data.semanticColors;
  return (
    <>
      {(["bannerText", "mobileMenuLabel"] as const).map((key) => (
        <div className={styles.group} key={key}>
          <LocalizedField
            id={`header-${key}`}
            label={t(key === "bannerText" ? "structure.shell.banner" : "structure.shell.mobile")}
            hint={key === "bannerText" ? t("structure.shell.hidden") : undefined}
            kind={key === "bannerText" ? "textarea" : undefined}
            rows={3}
            language={language}
            onLanguageChange={setLanguage}
            value={header[key] ?? { ar: "", en: "" }}
            onChange={(lang, text) =>
              onChange({ ...header, [key]: { ar: "", en: "", ...header[key], [lang]: text } })
            }
          />
          {key === "bannerText" && (
            <div className={styles.colors}>
              {(["bannerTextColor", "bannerBackgroundColor"] as const).map((field) => {
                const fallback =
                  field === "bannerTextColor" ? colors.textMuted : colors.surfaceSoft;
                return (
                  <ColorInput
                    key={field}
                    label={t(
                      field === "bannerTextColor"
                        ? "structure.shell.bannerTextColor"
                        : "structure.shell.bannerBackgroundColor"
                    )}
                    color={header[field] ?? fallback}
                    presets={[fallback]}
                    onChange={(color) => {
                      if (!disabled) onChange({ ...header, [field]: color });
                    }}
                    onReset={
                      header[field]
                        ? () => {
                            const next = { ...header };
                            delete next[field];
                            onChange(next);
                          }
                        : undefined
                    }
                    disabled={disabled}
                  />
                );
              })}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
