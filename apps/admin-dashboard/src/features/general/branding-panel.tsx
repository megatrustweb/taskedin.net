"use client";
import { useEffect, useState } from "react";
import { ImagePlus, Images, PenLine, X } from "lucide-react";
import {
  brandSummary,
  resolvePublicTheme,
  publicTypeScale,
  publicFontRoleFamilies
} from "@taskedin/shared-types-validation";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { LocalizedField } from "../../components/localized-field";
import { Button, Field, TextInput } from "../../components/ui";
import { TableIconButton } from "../../components/data-table/admin-data-table";
import { MediaLibraryDialog } from "../../components/media/media-library-dialog";
import { MediaThumbnail } from "../../components/media/media-thumbnail";
import type { BrandingSnapshot, MediaFile } from "../../lib/types";
import { BrandingDesignControls, ResetBrandGroup } from "./branding-design-controls";
import { brandColors, type Scheme } from "./branding-design";
import { identityDefaults, restoreBrandMedia } from "./branding-defaults";
import styles from "./general.module.css";

interface Props {
  saved: BrandingSnapshot;
  value: BrandingSnapshot;
  change: (next: BrandingSnapshot) => void;
}
const assets = [
  ["primaryLogoMediaId", "primaryLogo", "512 × 512", ["LOGO", "IMAGE"]],
  ["lightLogoMediaId", "lightLogo", "512 × 512", ["LOGO", "IMAGE"]],
  ["darkLogoMediaId", "darkLogo", "512 × 512", ["LOGO", "IMAGE"]],
  ["secondaryLogoMediaId", "secondaryLogo", "512 × 512", ["LOGO", "IMAGE"]],
  ["faviconMediaId", "favicon", "96 × 96", ["FAVICON", "ICON", "LOGO", "IMAGE"]],
  ["defaultOgImageMediaId", "image", "1200 × 630", ["IMAGE", "OG_IMAGE"]],
  ["companyProfileMediaId", "pdf", "", ["COMPANY_PROFILE", "PDF"]]
] as const;
function BrandAssets({ value, saved, change }: Readonly<Props>) {
  const { api, staff } = useAuth();
  const { t } = useAdminI18n();
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [incomplete, setIncomplete] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<(typeof assets)[number]>();
  const allowed = hasPermission(staff, "media.read");
  useEffect(() => {
    if (!allowed) return;
    let valid = true;
    void api.mediaOptions().then(
      (items) => {
        if (valid) {
          setMedia(items);
          setLoaded(true);
        }
      },
      () => {
        if (valid) setFailed(true);
      }
    );
    return () => {
      valid = false;
    };
  }, [allowed, api]);
  return (
    <section className={styles.panel}>
      <div className={styles.topline}>
        <h3>
          <Images size={18} aria-hidden />
          {t("general.assets")}
        </h3>
        {allowed && (
          <ResetBrandGroup
            disabled={!loaded}
            label={t("general.assets")}
            onReset={() => {
              const { next, missing } = restoreBrandMedia(value, saved, media);
              setIncomplete(missing.length > 0);
              change(next);
            }}
          />
        )}
      </div>
      {!allowed ? (
        <p className="notice">{t("structure.mediaRestricted")}</p>
      ) : (
        <>
          <p>{t("general.mediaHint")}</p>
          {incomplete ? (
            <p className="notice" role="status">
              {t("general.missingMediaDefault")}
            </p>
          ) : null}
          {failed && <p className="notice">{t("general.unavailable")}</p>}
          {assets.map((asset) => {
            const [key, name, size] = asset;
            const file = media.find((item) => item.id === value[key]);
            const label = t(`general.${name}`);
            return (
              <div key={key} className={styles.asset}>
                {file ? (
                  <MediaThumbnail key={file.id} item={file} />
                ) : (
                  <ImagePlus className={styles.placeholder} size={22} aria-hidden />
                )}
                <div>
                  <strong>{label}</strong>
                  {key === "companyProfileMediaId" && <small>{t("general.profileHint")}</small>}
                  {size && <small>{t("common.mediaSize", { size })}</small>}
                  {value[key] && (
                    <small dir="auto">{file?.fileName ?? t("media.picker.fileUnavailable")}</small>
                  )}
                </div>
                <div className={styles.actions}>
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={
                      (value[key] ? t("media.actions.replace") : t("media.actions.choose")) +
                      " · " +
                      label
                    }
                    onClick={() => setActive(asset)}
                  >
                    {value[key] ? t("media.actions.replace") : t("media.actions.choose")}
                  </Button>
                  {value[key] && (
                    <TableIconButton
                      label={t("media.actions.removeFromField", {
                        name: file?.fileName ?? label,
                        field: label
                      })}
                      icon={<X size={15} aria-hidden />}
                      onClick={() => change({ ...value, [key]: null })}
                    />
                  )}
                </div>
              </div>
            );
          })}
          {active && (
            <MediaLibraryDialog
              open
              allowedCategories={active[3]}
              onClose={() => setActive(undefined)}
              onSelect={(file) => {
                change({ ...value, [active[0]]: file.id });
                setMedia((items) => [file, ...items.filter((item) => item.id !== file.id)]);
                setActive(undefined);
              }}
            />
          )}
        </>
      )}
    </section>
  );
}

export function BrandingPanel({ value, saved, change }: Readonly<Props>) {
  const { t, locale } = useAdminI18n();
  const [language, setLanguage] = useState<"ar" | "en">(locale);
  const theme = resolvePublicTheme(value.themeConfig).data;
  const [scheme, setScheme] = useState<Scheme>("light");
  const palette = brandColors(theme, scheme);
  const font = theme.fontRoles[language];
  const scale = publicTypeScale(theme, language);
  const stack = (token: keyof typeof publicFontRoleFamilies) => {
    const family = publicFontRoleFamilies[token];
    return [family.family, ...family.fallback].join(", ");
  };
  const title = language === "ar" ? value.brandNameAr : value.brandNameEn;
  const description =
    language === "ar" ? value.brandShortDescriptionAr : value.brandShortDescriptionEn;
  return (
    <>
      <div className={styles.stack}>
        <section className={styles.panel}>
          <div className={styles.topline}>
            <h3>
              <PenLine size={18} aria-hidden />
              {t("general.identity")}
            </h3>
            <ResetBrandGroup
              label={t("general.identity")}
              onReset={() =>
                change({
                  ...value,
                  ...identityDefaults,
                  useLocalizedDescriptions: undefined
                })
              }
            />
          </div>
          <LocalizedField
            label={t("settings.branding.brandName")}
            language={language}
            onLanguageChange={setLanguage}
            maxLength={100}
            value={{ ar: value.brandNameAr ?? "", en: value.brandNameEn ?? "" }}
            onChange={(lang, text) =>
              change({ ...value, [lang === "ar" ? "brandNameAr" : "brandNameEn"]: text })
            }
          />
          <Field label={t("settings.branding.brandSlug")}>
            <TextInput
              dir="ltr"
              value={value.brandSlug ?? ""}
              maxLength={100}
              pattern="[a-zA-Z0-9_\-]+"
              onChange={(event) => change({ ...value, brandSlug: event.target.value || null })}
            />
          </Field>
          <LocalizedField
            label={t("settings.branding.shortDescription")}
            language={language}
            onLanguageChange={setLanguage}
            kind="formattedText"
            rows={5}
            maxLength={5000}
            value={{
              ar: value.brandShortDescriptionAr ?? "",
              en: value.brandShortDescriptionEn ?? ""
            }}
            onChange={(lang, text) =>
              change({
                ...value,
                [lang === "ar" ? "brandShortDescriptionAr" : "brandShortDescriptionEn"]: text
              })
            }
          />
          {(value.defaultSeoDescription ||
            value.footerDescriptionAr ||
            value.footerDescriptionEn) && (
            <label className={styles.check}>
              <input
                type="checkbox"
                className="admin-table-checkbox"
                checked={!!value.useLocalizedDescriptions}
                onChange={(event) =>
                  change({ ...value, useLocalizedDescriptions: event.target.checked || undefined })
                }
              />
              {t("general.legacyDescriptions")}
            </label>
          )}
        </section>
        <BrandingDesignControls
          value={value}
          theme={theme}
          scheme={scheme}
          onScheme={setScheme}
          language={language}
          onLanguage={setLanguage}
          change={change}
        />
      </div>
      <div className={styles.stack}>
        <section className={styles.panel}>
          <h3>
            {t("general.preview")} · {t(`general.${scheme}`)}
          </h3>
          <div
            className={styles.sample}
            dir={language === "ar" ? "rtl" : "ltr"}
            style={{
              color: palette.textPrimary,
              backgroundColor: palette.canvas,
              fontFamily: stack(font.body)
            }}
          >
            <strong
              style={{
                fontFamily: stack(font.display),
                fontSize: scale.headline.fontSize,
                fontWeight: scale.headline.fontWeight,
                lineHeight: 1.4
              }}
            >
              {title}
            </strong>
            <span
              style={{
                color: palette.textMuted,
                fontSize: scale.body.fontSize,
                fontWeight: scale.body.fontWeight
              }}
            >
              {brandSummary(description)}
            </span>
            <span
              style={{
                background: palette.primary,
                borderRadius: theme.radii.control,
                color: palette.onBrand,
                fontSize: scale.label.fontSize,
                fontWeight: scale.label.fontWeight
              }}
            >
              {t("general.sample")}
            </span>
          </div>
        </section>
        <BrandAssets value={value} saved={saved} change={change} />
      </div>
    </>
  );
}
