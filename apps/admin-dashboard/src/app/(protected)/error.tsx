"use client";

import { LayoutDashboard, RotateCcw, TriangleAlert } from "lucide-react";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { Button, LinkButton } from "../../components/ui";
import styles from "./not-found.module.css";

export default function ProtectedError({
  reset
}: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  const { t } = useAdminI18n();
  return (
    <section aria-labelledby="admin-route-error-title" className={styles.container} role="alert">
      <div className={styles.visual}>
        <span className={styles.icon} aria-hidden="true">
          <TriangleAlert size={50} strokeWidth={1.7} />
        </span>
        <h1 id="admin-route-error-title">
          <span>{t("shell.error.eyebrow")}</span>
          <span>{t("shell.error.title")}</span>
        </h1>
      </div>
      <p className={styles.description}>{t("shell.error.description")}</p>
      <div className={styles.actions}>
        <Button onClick={reset} type="button">
          <RotateCcw aria-hidden size={18} />
          {t("shell.error.tryAgain")}
        </Button>
        <LinkButton href="/dashboard" variant="secondary">
          <LayoutDashboard aria-hidden size={18} />
          {t("shell.error.dashboard")}
        </LinkButton>
      </div>
    </section>
  );
}
