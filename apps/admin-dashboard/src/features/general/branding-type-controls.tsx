"use client";
import {
  defaultPublicTheme,
  publicTypeScale,
  type PublicThemeConfig
} from "@taskedin/shared-types-validation";
import { Field, SelectInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { BrandingSnapshot } from "../../lib/types";
import { typography } from "./branding-design";
import design from "./branding-design.module.css";

export function BrandingTypeControls({
  theme,
  language,
  onLanguage,
  update
}: Readonly<{
  theme: PublicThemeConfig;
  language: "ar" | "en";
  onLanguage: (language: "ar" | "en") => void;
  update: (patch: Partial<PublicThemeConfig>, legacy?: Partial<BrandingSnapshot>) => void;
}>) {
  const { t } = useAdminI18n();
  const scale = publicTypeScale(theme, language);
  const changeScale = (next: PublicThemeConfig["typeScale"]) => {
    const patch =
      language === "ar"
        ? { typeScaleAr: next }
        : { typeScale: next, typeScaleAr: publicTypeScale(theme, "ar") };
    update(patch);
  };

  return (
    <>
      <div className={design.switch} role="group" aria-label={t("general.typeLanguage")}>
        {(["en", "ar"] as const).map((locale) => (
          <button
            key={locale}
            type="button"
            lang={locale}
            aria-pressed={language === locale}
            onClick={() => onLanguage(locale)}
          >
            {locale === "ar" ? "العربية" : "English"}
          </button>
        ))}
      </div>
      <div className={design.fonts}>
        {(["body", "display"] as const).map((key) =>
          language === "ar" ? (
            <Field
              key={key}
              label={t(key === "body" ? "general.arabicBody" : "general.arabicHeading")}
            >
              <SelectInput
                value={theme.fontRoles.ar[key]}
                onChange={(event) => {
                  const token =
                    event.currentTarget.value === "deviceArabic" ? "deviceArabic" : "systemArabic";
                  update({
                    fontRoles: { ...theme.fontRoles, ar: { ...theme.fontRoles.ar, [key]: token } }
                  });
                }}
              >
                <option value="systemArabic">Noto Sans Arabic</option>
                <option value="deviceArabic">Tahoma</option>
              </SelectInput>
            </Field>
          ) : (
            <Field
              key={key}
              label={t(key === "body" ? "general.englishFont" : "general.englishHeading")}
            >
              <SelectInput
                value={theme.fontRoles.en[key]}
                onChange={(event) => {
                  const token =
                    event.currentTarget.value === "inter" ? "inter" : "montserratAlternates";
                  update(
                    {
                      fontRoles: { ...theme.fontRoles, en: { ...theme.fontRoles.en, [key]: token } }
                    },
                    key === "body"
                      ? { fontFamily: token === "inter" ? "Inter" : "Montserrat Alternates" }
                      : {}
                  );
                }}
              >
                <option value="inter">Inter</option>
                <option value="montserratAlternates">Montserrat Alternates</option>
              </SelectInput>
            </Field>
          )
        )}
      </div>
      <p>{t("general.typeHint")}</p>
      <div className={design.scale}>
        <small>{t("general.typeRole")}</small>
        <small>{t("general.typeSize")}</small>
        <small>{t("general.typeWeight")}</small>
        {typography.map(([role, min, max]) => {
          const token = scale[role];
          const original = defaultPublicTheme.typeScale[role];
          const label = t(`general.type.${role}`);
          return (
            <div key={role} className={design.row}>
              <span style={{ fontWeight: token.fontWeight }}>{label}</span>
              <SelectInput
                aria-label={label + " · " + t("general.typeSize")}
                value={token.fontSize}
                onChange={(event) => {
                  const fontSize = Number(event.currentTarget.value);
                  const lineHeight = Math.round(
                    (fontSize * original.lineHeight) / original.fontSize
                  );
                  changeScale({ ...scale, [role]: { ...token, fontSize, lineHeight } });
                }}
              >
                {Array.from(
                  new Set([
                    ...Array.from({ length: max - min + 1 }, (_, i) => i + min),
                    token.fontSize
                  ])
                ).map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </SelectInput>
              <SelectInput
                aria-label={label + " · " + t("general.typeWeight")}
                value={token.fontWeight}
                onChange={(event) => {
                  const fontWeight = Number(event.currentTarget.value) as 400 | 500 | 600 | 700;
                  changeScale({ ...scale, [role]: { ...token, fontWeight } });
                }}
              >
                {[400, 500, 600, 700].map((weight) => (
                  <option key={weight} value={weight}>
                    {weight}
                  </option>
                ))}
              </SelectInput>
            </div>
          );
        })}
      </div>
    </>
  );
}
