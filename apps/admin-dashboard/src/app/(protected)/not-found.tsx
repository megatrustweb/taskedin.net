"use client";

import { ArrowLeft, FileQuestion, LayoutDashboard } from "lucide-react";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { usePreviousAdminHref } from "../../components/shell/admin-navigation-history";
import { LinkButton } from "../../components/ui";
import styles from "./not-found.module.css";

export function AdminNotFoundContent({ previousHref }: Readonly<{ previousHref: string | null }>) {
  const { t } = useAdminI18n();
  return (
    <section className={styles.container} aria-labelledby="admin-not-found-title">
      <div className={styles.visual}>
        <span className={styles.icon} aria-hidden="true">
          <FileQuestion size={54} strokeWidth={1.6} />
        </span>
        <h1 id="admin-not-found-title">
          <span>{t("shell.notFound.errorCode")}</span> <span>{t("shell.notFound.title")}</span>
        </h1>
      </div>
      <p className={styles.description}>
        {t(previousHref ? "shell.notFound.descriptionWithPrevious" : "shell.notFound.description")}
      </p>
      <div className={styles.actions}>
        <LinkButton href="/dashboard">
          <LayoutDashboard aria-hidden size={18} />
          {t("shell.notFound.dashboard")}
        </LinkButton>
        {previousHref ? (
          <LinkButton href={previousHref} variant="secondary">
            <ArrowLeft aria-hidden className="directional-icon" size={18} />
            {t("shell.notFound.previousPage")}
          </LinkButton>
        ) : null}
      </div>
    </section>
  );
}

export default function AdminNotFound() {
  const previousHref = usePreviousAdminHref();

  return <AdminNotFoundContent previousHref={previousHref} />;
}
