"use client";

import Link from "next/link";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { DashboardOverview } from "../../lib/types";

function buildConicGradient(segments: Array<{ count: number; color: string }>) {
  const total = segments.reduce((sum, item) => sum + item.count, 0);
  if (!total) return "conic-gradient(var(--admin-border) 0 100%)";
  let cursor = 0;
  return `conic-gradient(${segments
    .filter((item) => item.count > 0)
    .map((item) => {
      const start = cursor;
      cursor += (item.count / total) * 100;
      return `${item.color} ${start}% ${cursor}%`;
    })
    .join(", ")})`;
}

function HealthDonut({
  label,
  value,
  detail,
  segments
}: Readonly<{
  label: string;
  value: string | number;
  detail: string;
  segments: Array<{ label: string; count: number; color: string }>;
}>) {
  const { list, number, t } = useOptionalAdminI18n();
  const summary = list(segments.map((item) => `${item.label} ${number(item.count)}`));
  return (
    <div className="dashboard-health-donut">
      <div
        aria-label={t("dashboard.health.summary", { label, summary })}
        className="dashboard-donut"
        role="img"
        style={{ background: buildConicGradient(segments) }}
      >
        <div>
          <strong>{value}</strong>
          <span>{detail}</span>
        </div>
      </div>
      <div className="dashboard-health-donut__copy">
        <h3>{label}</h3>
        <div className="dashboard-health-legend">
          {segments.map((item) => (
            <span key={item.label}>
              <i style={{ background: item.color }} />
              {item.label}
              <strong>{number(item.count)}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardOperationalHealth({ data }: Readonly<{ data: DashboardOverview }>) {
  const { number, t } = useOptionalAdminI18n();
  const requests = data.summary.requests;
  const odoo = data.summary.odoo;
  return (
    <section className="dashboard-widget dashboard-widget--health">
      <div className="dashboard-widget__heading">
        <div>
          <span className="dashboard-widget__eyebrow">{t("dashboard.health.eyebrow")}</span>
          <h2>{t("dashboard.health.title")}</h2>
          <p>{t("dashboard.health.description")}</p>
        </div>
      </div>
      <div className="dashboard-health-grid">
        {requests ? (
          <Link className="dashboard-health-link" href="/forms/requests">
            <HealthDonut
              detail={t("dashboard.health.requests.detail")}
              label={t("dashboard.health.requests.label")}
              segments={[
                {
                  color: "var(--admin-color-chart-series-1)",
                  count: requests.new,
                  label: t("dashboard.health.requests.new")
                },
                {
                  color: "var(--admin-color-chart-series-2)",
                  count: requests.inProgress,
                  label: t("dashboard.health.requests.inProgress")
                },
                {
                  color: "var(--admin-color-success-text)",
                  count: requests.resolved,
                  label: t("dashboard.health.requests.resolved")
                }
              ]}
              value={number(requests.open)}
            />
          </Link>
        ) : null}
        {odoo ? (
          <Link className="dashboard-health-link" href="/forms/odoo">
            <HealthDonut
              detail={t("dashboard.health.odoo.detail")}
              label={t("dashboard.health.odoo.label")}
              segments={[
                {
                  color: "var(--admin-color-success-text)",
                  count: odoo.success,
                  label: t("dashboard.health.odoo.success")
                },
                {
                  color: "var(--admin-color-warning-text)",
                  count: odoo.pending + odoo.retrying,
                  label: t("dashboard.health.odoo.pendingRetry")
                },
                {
                  color: "var(--admin-color-danger-text)",
                  count: odoo.failed,
                  label: t("dashboard.health.odoo.failed")
                }
              ]}
              value={
                odoo.successRate === null
                  ? t("common.values.unavailable")
                  : number(odoo.successRate / 100, {
                      style: "percent",
                      maximumFractionDigits: 0
                    })
              }
            />
          </Link>
        ) : null}
      </div>
      {!requests && !odoo ? (
        <div className="dashboard-widget-empty">{t("dashboard.health.restricted")}</div>
      ) : null}
    </section>
  );
}
