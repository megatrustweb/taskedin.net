"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { getAdminIntlLocale } from "../../../i18n/admin-locale";
import { useAuth } from "../../../lib/auth-context";
import type { AppDownloadMetrics } from "../../../lib/types";
import styles from "./app-download-metrics-panel.module.css";

export type AppDownloadMetricsViewState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; metrics: AppDownloadMetrics };

const metricLabels = [
  ["totalScans", "widgets.metrics.total"],
  ["iosScans", "widgets.metrics.ios"],
  ["androidScans", "widgets.metrics.android"],
  ["otherScans", "widgets.metrics.other"]
] as const;

export function AppDownloadMetricsView({
  locale,
  onRetry,
  state
}: Readonly<{
  locale?: string;
  onRetry?: () => void;
  state: AppDownloadMetricsViewState;
}>) {
  const { locale: adminLocale, t } = useOptionalAdminI18n();
  const formattingLocale = locale ?? getAdminIntlLocale(adminLocale);
  if (state.kind === "loading") {
    return (
      <div aria-live="polite" className={styles.status}>
        {t("widgets.metrics.loading")}
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className={styles.error} role="alert">
        <p>{state.message}</p>
        {onRetry ? (
          <Button onClick={onRetry} type="button" variant="secondary">
            {t("widgets.metrics.retry")}
          </Button>
        ) : null}
      </div>
    );
  }

  const metrics = state.metrics;
  if (!metrics.available) {
    return <div className={styles.status}>{t("widgets.metrics.unavailable")}</div>;
  }

  const number = new Intl.NumberFormat(formattingLocale);
  const lastScannedAt = metrics.lastScannedAt
    ? new Intl.DateTimeFormat(formattingLocale, {
        dateStyle: "medium",
        timeStyle: "short"
      }).format(new Date(metrics.lastScannedAt))
    : t("widgets.metrics.never");

  return (
    <div className={styles.content}>
      {metrics.totalScans === 0 ? (
        <p className={styles.zeroState}>{t("widgets.metrics.zero")}</p>
      ) : null}
      <dl className={styles.metricGrid}>
        {metricLabels.map(([key, labelKey]) => (
          <div className={styles.metric} key={key}>
            <dt>{t(labelKey)}</dt>
            <dd>{number.format(metrics[key])}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.lastScan}>
        <span>{t("widgets.metrics.lastScan")}</span>
        <strong>{lastScannedAt}</strong>
      </p>
    </div>
  );
}

export function AppDownloadMetricsPanel({ subjectId }: Readonly<{ subjectId: string }>) {
  const { api, staff } = useAuth();
  const canRead = staff?.permissions.includes("app_download.read");
  const { t } = useOptionalAdminI18n();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AppDownloadMetricsViewState>({ kind: "loading" });

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setState({ kind: "loading" });
    void api
      .appDownloadMetrics(subjectId)
      .then((metrics) => {
        if (active) setState({ kind: "ready", metrics });
      })
      .catch((error: unknown) => {
        if (!active) return;
        void error;
        setState({
          kind: "error",
          message: t("widgets.metrics.error")
        });
      });
    return () => {
      active = false;
    };
  }, [api, attempt, subjectId, t, canRead]);
  if (!canRead) return null;

  return (
    <section aria-label={t("widgets.metrics.heading")} className={styles.panel}>
      <h4>{t("widgets.metrics.heading")}</h4>
      <AppDownloadMetricsView onRetry={() => setAttempt((value) => value + 1)} state={state} />
    </section>
  );
}

export function AppDownloadRoutingPanel({ subjectId }: Readonly<{ subjectId: string }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <section aria-labelledby="app-download-routing-title" className="panel stack">
      <div className="stack compact">
        <h3 id="app-download-routing-title">{t("widgets.routing.title")}</h3>
        <p className="muted">{t("widgets.routing.description")}</p>
        <Link href="/settings/external-links">{t("widgets.routing.manage")}</Link>
      </div>
      <AppDownloadMetricsPanel subjectId={subjectId} />
    </section>
  );
}
