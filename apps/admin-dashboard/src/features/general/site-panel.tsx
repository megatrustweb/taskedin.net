import { AnalyticsChoices } from "./analytics-choices";
import { useState } from "react";
import {
  ExternalLink,
  Earth,
  FileSearch,
  LineChart,
  LockKeyhole,
  Route,
  type LucideIcon
} from "lucide-react";
import {
  readRobotsPaths,
  siteRobotsText,
  normalizedSiteAddress,
  siteAnalyticsMode,
  resolveSiteSeo,
  formatSiteTitle,
  taskedinSeoDefaults,
  siteRobotsRules
} from "@taskedin/shared-types-validation";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { Button, Field, TextInput, SelectInput, TextareaInput } from "../../components/ui";
import { LocalizedField } from "../../components/localized-field";
import { DiscoverySummary, RoutesPreview } from "./routes-preview";
import type { SiteSettings } from "../../lib/types";
import type { SiteTab } from "./site-data";
import styles from "./general.module.css";

interface Props {
  tab: SiteTab;
  value: SiteSettings;
  change: (value: SiteSettings) => void;
}
function Heading({ Icon, title }: Readonly<{ Icon: LucideIcon; title: string }>) {
  return (
    <h3>
      <Icon size={18} aria-hidden />
      {title}
    </h3>
  );
}

export function SitePanel({ tab, value, change }: Readonly<Props>) {
  const { locale, t } = useAdminI18n();
  const [language, setLanguage] = useState<"ar" | "en">(locale);
  const update = (patch: Partial<SiteSettings>) => change({ ...value, ...patch });
  const site = normalizedSiteAddress(value.siteUrl, "siteUrl") ?? "";
  const seo = value.seo ?? resolveSiteSeo(undefined);
  const pathname = tab === "robots" ? "/robots.txt" : "/sitemap.xml";
  const pattern = language === "ar" ? seo.titlePatternAr : seo.titlePatternEn;
  const activePaths = readRobotsPaths(value.robotsTxt);
  const fileRef = site ? (
    <a href={site + pathname} target="_blank" rel="noreferrer" className={styles.open}>
      <ExternalLink size={15} aria-hidden />
      {t("general.openFile")}
    </a>
  ) : null;
  const effectiveRules = value.maintenanceMode ? "/" : value.robotsTxt;
  const preview =
    siteRobotsText(effectiveRules) +
    (site &&
    value.sitemapEnabled !== false &&
    !siteRobotsRules(effectiveRules).disallow.includes("/")
      ? "\nSitemap: " + site + "/sitemap.xml"
      : "");
  if (tab === "site") {
    return (
      <>
        <section className={styles.panel}>
          <Heading Icon={Earth} title={t("settings.site.core")} />
          <p>{t("general.siteInfo")}</p>
          <Field label={t("settings.site.defaultLanguage")}>
            <SelectInput
              value={value.defaultLanguage}
              onChange={(event) =>
                update({ defaultLanguage: event.target.value === "AR" ? "AR" : "EN" })
              }
            >
              <option value="AR">{t("settings.site.defaultLanguage.ar")}</option>
              <option value="EN">{t("settings.site.defaultLanguage.en")}</option>
            </SelectInput>
          </Field>
          {(["siteUrl", "adminUrl", "apiUrl"] as const).map((key) => (
            <Field key={key} label={t(`settings.site.${key}`)}>
              <TextInput
                dir="ltr"
                type="url"
                maxLength={2048}
                value={value[key] ?? ""}
                onChange={(event) => update({ [key]: event.target.value })}
              />
            </Field>
          ))}
          <small>{t("general.siteUrlHelp")}</small>
          <label className={styles.check}>
            <input
              className="admin-table-checkbox"
              type="checkbox"
              checked={value.publicPageLoaderEnabled !== false}
              onChange={(event) => update({ publicPageLoaderEnabled: event.target.checked })}
            />
            {t("general.loader")}
          </label>
          <label className={styles.check}>
            <input
              className="admin-table-checkbox"
              type="checkbox"
              checked={value.maintenanceMode}
              onChange={(event) => update({ maintenanceMode: event.target.checked })}
            />
            {t("settings.site.maintenance")}
          </label>
          {value.maintenanceMode && <div className="notice">{t("general.maintenance")}</div>}
        </section>
        <RoutesPreview value={value} site={site} update={update} />
      </>
    );
  }
  if (tab === "seo")
    return (
      <>
        <section className={styles.panel}>
          <Heading Icon={FileSearch} title={t("shell.navigation.seoSettings")} />
          <p>{t("general.seoInfo")}</p>
          <LocalizedField
            language={language}
            onLanguageChange={setLanguage}
            label={t("general.titlePattern")}
            maxLength={160}
            value={{ ar: seo.titlePatternAr, en: seo.titlePatternEn }}
            onChange={(lang, text) =>
              update({
                seo: { ...seo, [lang === "ar" ? "titlePatternAr" : "titlePatternEn"]: text }
              })
            }
          />
          <small>{t("general.patternHint")}</small>
          <LocalizedField
            language={language}
            onLanguageChange={setLanguage}
            label={t("general.defaultDesc")}
            kind="textarea"
            rows={5}
            maxLength={500}
            value={{ ar: seo.descriptionAr, en: seo.descriptionEn }}
            onChange={(lang, text) =>
              update({ seo: { ...seo, [lang === "ar" ? "descriptionAr" : "descriptionEn"]: text } })
            }
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => update({ seo: { ...taskedinSeoDefaults } })}
          >
            {t("general.useSeoDefaults")}
          </Button>
        </section>
        <section className={styles.panel}>
          <Heading Icon={Earth} title={t("general.preview")} />
          <div className={styles.search} dir={language === "ar" ? "rtl" : "ltr"}>
            <small dir="ltr">{site}</small>
            <strong>
              {formatSiteTitle(
                pattern || "{title} | {brand}",
                language === "ar" ? "إدارة المشاريع" : "Project management",
                language === "ar" ? "تاسكدين" : "Taskedin"
              )}
            </strong>
            <span>{language === "ar" ? seo.descriptionAr : seo.descriptionEn}</span>
          </div>
        </section>
      </>
    );
  if (tab === "analytics")
    return (
      <>
        <section className={styles.panel}>
          <Heading Icon={LineChart} title={t("general.tracking")} />
          <Field label={t("general.tracking")}>
            <SelectInput
              value={value.analyticsMode ?? "auto"}
              onChange={(event) =>
                update({ analyticsMode: siteAnalyticsMode.parse(event.target.value) })
              }
            >
              {siteAnalyticsMode.options.map((mode) => (
                <option key={mode} value={mode}>
                  {mode === "ga4" || mode === "gtm" ? mode.toUpperCase() : t(`general.${mode}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("general.ga")}>
            <TextInput
              dir="ltr"
              placeholder="G-…"
              maxLength={34}
              value={value.ga4MeasurementId ?? ""}
              onChange={(event) => update({ ga4MeasurementId: event.target.value })}
            />
          </Field>
          <Field label={t("general.gtm")}>
            <TextInput
              dir="ltr"
              placeholder="GTM-…"
              maxLength={36}
              value={value.gtmContainerId ?? ""}
              onChange={(event) => update({ gtmContainerId: event.target.value })}
            />
          </Field>
        </section>
        <section className={styles.panel}>
          <Heading Icon={LockKeyhole} title={t("shell.navigation.analytics")} />
          <p>{t("general.analyticsInfo")}</p>
          <AnalyticsChoices value={value} update={update} />
          {(value.analyticsMode === "both" || value.analyticsMode === "auto") && (
            <div className="notice">{t("general.duplicate")}</div>
          )}
        </section>
      </>
    );
  return (
    <>
      <section className={styles.panel}>
        {tab === "sitemap" ? (
          <>
            <Heading Icon={Route} title={t("shell.navigation.sitemap")} />
            <label className={styles.check}>
              <input
                className="admin-table-checkbox"
                type="checkbox"
                checked={value.sitemapEnabled !== false}
                onChange={(event) => update({ sitemapEnabled: event.target.checked })}
              />
              {t("general.sitemapEnabled")}
            </label>
            <p>{t("general.sitemapInfo")}</p>
          </>
        ) : (
          <>
            <Heading Icon={LockKeyhole} title={t("shell.navigation.robots")} />
            <p>{t("general.robotsInfo")}</p>
            <Field label={t("general.extraPaths")}>
              <TextareaInput
                dir="ltr"
                rows={7}
                maxLength={8000}
                value={value.robotsTxt ?? ""}
                onChange={(event) => update({ robotsTxt: event.target.value })}
              />
            </Field>
            {!activePaths && <div className="notice">{t("general.invalidPaths")}</div>}
            <label className={styles.check}>
              <input
                className="admin-table-checkbox"
                type="checkbox"
                checked={!!activePaths?.includes("/")}
                disabled={!activePaths}
                onChange={(event) =>
                  update({
                    robotsTxt: (event.target.checked
                      ? [...(activePaths ?? []), "/"]
                      : (activePaths ?? []).filter((path) => path !== "/")
                    ).join("\n")
                  })
                }
              />
              {t("general.crawlNone")}
            </label>
          </>
        )}
      </section>
      <section className={styles.panel}>
        <Heading Icon={Earth} title={t("general.preview")} />
        <code className={styles.code} dir="ltr">
          {tab === "robots" ? preview : site + pathname}
        </code>
        {fileRef}
        <DiscoverySummary value={value} site={site} />
        <strong>{t("general.privateAdmin")}</strong>
        <small>{t("general.privateHelp")}</small>
        <a href={pathname} target="_blank" rel="noreferrer" className={styles.open}>
          <ExternalLink size={15} aria-hidden />
          {t("general.openAdminFile")}
        </a>
      </section>
    </>
  );
}
