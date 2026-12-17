import Link from "next/link";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { BilingualTableTitle } from "../../../components/pages/bilingual-table-cells";
import { localizedPageStatus } from "../../../components/pages/page-localization";
import { Badge } from "../../../components/ui";
import type { Destination } from "./model";
import styles from "./deletion.module.css";

const kinds = [
  "page",
  "feature",
  "blog",
  "navigation",
  "footer",
  "redirect",
  "popup",
  "faq",
  "template",
  "block",
  "settings",
  "other"
] as const;
function usageKind(value: string) {
  return kinds.find((kind) => kind === value) ?? "other";
}

export function UsageList({
  destinations,
  title,
  canBrowse
}: Readonly<{ destinations: readonly Destination[]; title: string; canBrowse: boolean }>) {
  const i18n = useOptionalAdminI18n();
  const { t, locale } = i18n;
  if (!destinations.length) return null;
  return (
    <section className={styles.usage}>
      <h3>{title}</h3>
      <ul className="taxonomy-dependency-list">
        {destinations.map(({ kind, id, pageId, titleAr, titleEn, status }, i) => {
          const scope =
            kind === "feature"
              ? "features"
              : kind === "blog"
                ? "blogs"
                : kind === "page"
                  ? "pages"
                  : undefined;
          const title =
            titleAr && titleEn && titleAr !== titleEn ? (
              <BilingualTableTitle ar={titleAr} en={titleEn} locale={locale} />
            ) : (
              <bdi>{titleAr || titleEn || t("common.values.unavailable")}</bdi>
            );
          return (
            <li key={kind + "-" + id + "-" + i}>
              {canBrowse && scope && pageId ? (
                <Link
                  className={styles.title}
                  href={"/" + scope + "/" + encodeURIComponent(pageId)}
                >
                  {title}
                </Link>
              ) : (
                <div className={styles.title}>{title}</div>
              )}
              <small>{t(`pageBuilder.deletion.kind.${usageKind(kind)}`)}</small>
              {status === "SCHEDULED" ? (
                <Badge tone="orange">{t("common.domain.status.scheduled")}</Badge>
              ) : status === "DRAFT" || status === "PUBLISHED" || status === "ARCHIVED" ? (
                <Badge tone={status === "PUBLISHED" ? "green" : "orange"}>
                  {localizedPageStatus(status, i18n)}
                </Badge>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
