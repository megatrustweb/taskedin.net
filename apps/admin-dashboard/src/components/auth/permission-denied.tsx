"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./permission-denied.module.css";

export function PermissionDenied({ page = false }: Readonly<{ page?: boolean }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <section className={styles.panel} data-page={page} role="alert">
      <div className={styles.symbol}>
        <ShieldAlert aria-hidden size={25} />
        <bdi>403</bdi>
      </div>
      <div className={styles.content}>
        <strong>{t("administration.denied.title")}</strong>
        <p>{t("common.errors.forbidden")}</p>
        <small>{t("administration.denied.tip")}</small>
        {page ? (
          <Link href="/dashboard" className="button secondary">
            {t("administration.denied.home")}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
