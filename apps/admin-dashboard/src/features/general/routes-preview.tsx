"use client";
import { useState, useEffect } from "react";
import { ExternalLink, Route } from "lucide-react";
import {
  discoveryPaths,
  publicPageTreeResponseSchema,
  publishedPath,
  type PublicPageTreeEntry
} from "@taskedin/shared-types-validation";
import { BidiUrl } from "../../components/bidi-isolate";
import { SearchableSelect } from "../../components/searchable-select";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import type { SiteSettings } from "../../lib/types";
import { Button } from "../../components/ui";
import styles from "./general.module.css";

function usePublishedPages() {
  const { api } = useAuth();
  const [pages, setPages] = useState<PublicPageTreeEntry[] | null>();
  useEffect(() => {
    const controller = new AbortController();
    void api
      .request<unknown>("/public/pages/tree", { signal: controller.signal, cache: "no-store" })
      .then((data) => {
        const result = publicPageTreeResponseSchema.safeParse(data);
        if (!controller.signal.aborted) setPages(result.success ? result.data : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPages(null);
      });
    return () => controller.abort();
  }, [api]);
  return pages;
}

type Props = { value: SiteSettings; site: string };
export function RoutesPreview({
  value,
  site,
  update
}: Readonly<Props & { update: (patch: Partial<SiteSettings>) => void }>) {
  const { t, locale } = useAdminI18n();
  const pages = usePublishedPages();
  const defaultLanguage = value.defaultLanguage === "AR" ? "ar" : "en";
  const byId = new Map(pages?.map((page) => [page.id, page]));
  const options = (pages ?? [])
    .flatMap((page) => {
      if (page.purpose === "HOME") return [];
      const ar = publishedPath(page, byId, "ar", defaultLanguage);
      const en = publishedPath(page, byId, "en", defaultLanguage);
      if (!ar || !en) return [];
      return [
        {
          value: page.id,
          label: locale === "ar" ? page.titleAr : page.titleEn,
          detail: locale === "ar" ? ar : en,
          detailIsUrl: true,
          keywords: [page.titleAr, page.titleEn, ar, en].join(" "),
          ar,
          en
        }
      ];
    })
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const selected = options.find((item) => item.value === value.landingPageId);
  const missing = pages && value.landingPageId && !selected;
  const home = { value: "", label: t("general.originalHome") };
  return (
    <section className={styles.panel}>
      <h3>
        <Route aria-hidden size={18} />
        {t("general.routes")}
      </h3>
      <p>{t("general.landingHint")}</p>
      <SearchableSelect
        label={t("general.landingPage")}
        disabled={!pages}
        value={selected?.value ?? ""}
        options={[home, ...options]}
        onChange={(id) => update({ landingPageId: id || null })}
      />
      {pages === null && (
        <div role="alert" className="notice">
          {t("general.routesUnavailable")}
        </div>
      )}
      {missing && <div className="notice">{t("general.expiredPage")}</div>}
      {(["ar", "en"] as const).map((lang) => {
        const root = lang === defaultLanguage ? "/" : "/" + lang;
        const path = selected?.[lang] ?? root;
        return (
          <div key={lang} className={styles.route}>
            <strong>
              {t(lang === "ar" ? "settings.header.arabic" : "settings.header.english")}
            </strong>
            <span>
              <code dir="ltr">
                {root !== path && root + " → "}
                <BidiUrl>{path}</BidiUrl>
              </code>
              {site && (
                <a href={site + path} target="_blank" rel="noreferrer" className={styles.open}>
                  {t("general.openRoute")}
                  <ExternalLink aria-hidden size={14} />
                </a>
              )}
            </span>
          </div>
        );
      })}
      {value.landingPageId && (
        <Button type="button" variant="secondary" onClick={() => update({ landingPageId: null })}>
          {t("general.restoreHome")}
        </Button>
      )}
      <small>{t("general.pathOwner")}</small>
    </section>
  );
}

export function DiscoverySummary({ value, site }: Readonly<Props>) {
  const pages = usePublishedPages();
  const { t } = useAdminI18n();
  const [limit, setLimit] = useState(4);
  if (!pages)
    return pages === null ? (
      <div role="alert" className="notice">
        {t("general.routesUnavailable")}
      </div>
    ) : null;
  const entries =
    value.sitemapEnabled === false || value.maintenanceMode
      ? []
      : discoveryPaths(pages, {
          defaultLanguage: value.defaultLanguage === "AR" ? "ar" : "en",
          landingPageId: value.landingPageId,
          robotsTxt: value.robotsTxt
        });
  const ar = entries.filter((entry) => entry.language === "ar").length;
  return (
    <div className={styles.route}>
      <strong>
        {t("general.indexedPaths")} · {entries.length}
      </strong>
      <span>
        {t("settings.header.arabic")} · {ar} / {t("settings.header.english")} ·{" "}
        {entries.length - ar}
      </span>
      {entries.slice(0, limit).map((entry) =>
        site ? (
          <a
            key={entry.path}
            target="_blank"
            rel="noreferrer"
            className={styles.open}
            href={site + entry.path}
          >
            <code dir="ltr">
              <BidiUrl>{entry.path}</BidiUrl>
            </code>
          </a>
        ) : (
          <code key={entry.path} dir="ltr">
            <BidiUrl>{entry.path}</BidiUrl>
          </code>
        )
      )}
      {entries.length > limit && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => setLimit((current) => current + 20)}
        >
          {t("general.morePaths")}
        </Button>
      )}
    </div>
  );
}
