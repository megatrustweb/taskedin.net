"use client";
import { useEffect, useState } from "react";
import { ImagePlus, Images, Palette, PenLine, X } from "lucide-react";
import {
  brandSummary,
  resolvePublicTheme,
  type PublicThemeConfig
} from "@taskedin/shared-types-validation";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { LocalizedField } from "../../components/localized-field";
import { Button, Field, SelectInput, TextInput } from "../../components/ui";
import { TableIconButton } from "../../components/data-table/admin-data-table";
import { MediaLibraryDialog } from "../../components/media/media-library-dialog";
import { MediaThumbnail } from "../../components/media/media-thumbnail";
import type { BrandingSnapshot, MediaFile } from "../../lib/types";
import styles from "./general.module.css";

interface Props {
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
const colors = [
  ["primary", "primaryColor"],
  ["secondary", "secondaryColor"],
  ["textPrimary", "textColor"],
  ["surfaceDefault", "backgroundColor"]
] as const;

function BrandAssets({ value, change }: Readonly<Props>) {
  const { api, staff } = useAuth();
  const { t } = useAdminI18n();
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<(typeof assets)[number]>();
  const allowed = hasPermission(staff, "media.read");
  useEffect(() => {
    if (!allowed) return;
    let valid = true;
    void api.mediaOptions().then(
      (items) => {
        if (valid) setMedia(items);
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
      <h3>
        <Images size={18} aria-hidden />
        {t("general.assets")}
      </h3>
      {!allowed ? (
        <p className="notice">{t("structure.mediaRestricted")}</p>
      ) : (
        <>
          <p>{t("general.mediaHint")}</p>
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

export function BrandingPanel({ value, change }: Readonly<Props>) {
  const { t, locale } = useAdminI18n();
  const [language, setLanguage] = useState<"ar" | "en">(locale);
  const theme = resolvePublicTheme(value.themeConfig).data;
  const setTheme = (patch: Partial<PublicThemeConfig>, legacy: Partial<BrandingSnapshot>) =>
    change({ ...value, ...legacy, themeConfig: { ...theme, ...patch } });
  const palette = theme.semanticColors;
  const title = language === "ar" ? value.brandNameAr : value.brandNameEn;
  const description =
    language === "ar" ? value.brandShortDescriptionAr : value.brandShortDescriptionEn;
  return (
    <>
      <div className={styles.stack}>
        <section className={styles.panel}>
          <h3>
            <PenLine size={18} aria-hidden />
            {t("general.identity")}
          </h3>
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
        <section className={styles.panel}>
          <h3>
            <Palette size={18} aria-hidden />
            {t("general.design")}
          </h3>
          <div className={styles.pair}>
            {colors.map(([key, field]) => (
              <Field key={field} label={t(`settings.branding.${field}`)}>
                <TextInput
                  type="color"
                  value={palette[key]}
                  onChange={(event) => {
                    const next = event.target.value;
                    const brand = { ...theme.gradients.brand };
                    if (key === "primary" && brand.from === palette.primary) brand.from = next;
                    if (key === "secondary" && brand.to === palette.secondary) brand.to = next;
                    setTheme(
                      {
                        semanticColors: { ...palette, [key]: next },
                        gradients: { ...theme.gradients, brand }
                      },
                      { [field]: next }
                    );
                  }}
                />
              </Field>
            ))}
            <Field label={t("settings.branding.accentColor")}>
              <TextInput
                type="color"
                value={theme.gradients.brand.to}
                onChange={(event) =>
                  setTheme(
                    {
                      gradients: {
                        ...theme.gradients,
                        brand: { ...theme.gradients.brand, to: event.target.value }
                      }
                    },
                    { accentColor: event.target.value }
                  )
                }
              />
            </Field>
            <Field label={t("general.buttonRadius")}>
              <TextInput
                type="number"
                min={0}
                max={64}
                step={1}
                value={theme.radii.control}
                onChange={(event) => {
                  const radius = Number(event.target.value);
                  if (radius >= 0 && radius <= 64)
                    setTheme(
                      { radii: { ...theme.radii, control: radius } },
                      { buttonRadius: radius + "px" }
                    );
                }}
              />
            </Field>
          </div>
          <Field label={t("general.englishFont")}>
            <SelectInput
              value={theme.fontRoles.en.body}
              onChange={(event) => {
                const body = event.target.value === "inter" ? "inter" : "montserratAlternates";
                setTheme(
                  { fontRoles: { ...theme.fontRoles, en: { ...theme.fontRoles.en, body } } },
                  { fontFamily: body === "inter" ? "Inter" : "Montserrat Alternates" }
                );
              }}
            >
              <option value="inter">Inter</option>
              <option value="montserratAlternates">Montserrat Alternates</option>
            </SelectInput>
          </Field>
        </section>
      </div>
      <div className={styles.stack}>
        <section className={styles.panel}>
          <h3>{t("general.preview")}</h3>
          <div
            className={styles.sample}
            dir={language === "ar" ? "rtl" : "ltr"}
            style={{ color: palette.textPrimary, backgroundColor: palette.surfaceDefault }}
          >
            <strong>{title}</strong>
            <span>{brandSummary(description)}</span>
            <span style={{ background: palette.primary, borderRadius: theme.radii.control }}>
              {t("general.sample")}
            </span>
          </div>
        </section>
        <BrandAssets value={value} change={change} />
      </div>
    </>
  );
}
