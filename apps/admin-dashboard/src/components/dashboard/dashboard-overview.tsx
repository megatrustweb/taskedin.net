"use client";

import Link from "next/link";
import { ArrowUpRight, CloudCog, FileText, ImagePlus, ListTodo, RefreshCw } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AuthenticatedStaff, DashboardOverview, DashboardRange } from "../../lib/types";
import { BidiIsolate } from "../bidi-isolate";
import { DashboardActivityChart, DashboardContentChart } from "./dashboard-charts";
import { getDashboardFirstName } from "./dashboard-config";
import { DashboardOperationalHealth } from "./dashboard-operational-health";
import {
  DashboardAttentionQueue,
  DashboardQuickActions,
  DashboardRecentActivity
} from "./dashboard-overview-sections";

type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

function DashboardKpi({
  icon: Icon,
  label,
  value,
  detail,
  href,
  tone
}: Readonly<{
  icon: IconComponent;
  label: string;
  value: string | number;
  detail: string;
  href?: string;
  tone: "purple" | "teal" | "green" | "amber";
}>) {
  const body = (
    <>
      <div className={`dashboard-kpi__icon ${tone}`}>
        <Icon aria-hidden="true" size={20} />
      </div>
      <div className="dashboard-kpi__copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
      {href ? <ArrowUpRight aria-hidden className="dashboard-kpi__arrow" size={17} /> : null}
    </>
  );

  return href ? (
    <Link className="dashboard-kpi" href={href}>
      {body}
    </Link>
  ) : (
    <div className="dashboard-kpi">{body}</div>
  );
}

export function DashboardOverviewView({
  data,
  staff,
  range,
  refreshing,
  onRangeChange,
  onRefresh
}: Readonly<{
  data: DashboardOverview;
  staff: AuthenticatedStaff | null;
  range: DashboardRange;
  refreshing: boolean;
  onRangeChange: (range: DashboardRange) => void;
  onRefresh: () => void;
}>) {
  const { date, number, t } = useOptionalAdminI18n();
  const pages = data.summary.pages;
  const media = data.summary.media;
  const requests = data.summary.requests;
  const odoo = data.summary.odoo;

  return (
    <div className="dashboard-overview">
      <section className="dashboard-welcome">
        <div>
          <span className="dashboard-welcome__eyebrow">{t("dashboard.welcome.eyebrow")}</span>
          <h1>
            {t("dashboard.welcome.title", {
              name: getDashboardFirstName(staff?.displayName, t("dashboard.welcome.adminFallback"))
            })}
          </h1>
          <p>{t("dashboard.welcome.description")}</p>
        </div>
        <div className="dashboard-welcome__status">
          <div className="dashboard-welcome__status-top">
            <span className="dashboard-welcome__live">
              <i /> {t("dashboard.welcome.live")}
            </span>
            <button
              aria-label={
                refreshing ? t("dashboard.welcome.refreshing") : t("dashboard.welcome.refresh")
              }
              className="dashboard-welcome__refresh"
              disabled={refreshing}
              onClick={onRefresh}
              title={
                refreshing ? t("dashboard.welcome.refreshing") : t("dashboard.welcome.refresh")
              }
              type="button"
            >
              <RefreshCw
                aria-hidden
                className={refreshing ? "dashboard-refresh-icon" : undefined}
                size={15}
              />
            </button>
          </div>
          <time dateTime={data.generatedAt}>
            {t("dashboard.welcome.updated", {
              time: date(data.generatedAt, { hour: "numeric", minute: "2-digit" })
            })}
          </time>
          <dl aria-label={t("dashboard.welcome.versions")} className="dashboard-version-list">
            <div>
              <dt>{t("dashboard.welcome.version.public")}</dt>
              <dd>
                <BidiIsolate kind="technical">v{data.versions.public}</BidiIsolate>
              </dd>
            </div>
            <div>
              <dt>{t("dashboard.welcome.version.admin")}</dt>
              <dd>
                <BidiIsolate kind="technical">v{data.versions.admin}</BidiIsolate>
              </dd>
            </div>
            <div>
              <dt>{t("dashboard.welcome.version.api")}</dt>
              <dd>
                <BidiIsolate kind="technical">v{data.versions.api}</BidiIsolate>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section aria-label={t("dashboard.kpi.keyMetrics")} className="dashboard-kpi-grid">
        {pages ? (
          <DashboardKpi
            detail={t("dashboard.kpi.totalPages", { count: number(pages.total) })}
            href="/pages"
            icon={FileText}
            label={t("dashboard.kpi.publishedPages")}
            tone="purple"
            value={number(pages.published)}
          />
        ) : null}
        {requests ? (
          <DashboardKpi
            detail={t("dashboard.kpi.resolved", { count: number(requests.resolved) })}
            href="/forms/requests"
            icon={ListTodo}
            label={t("dashboard.kpi.openRequests")}
            tone="amber"
            value={number(requests.open)}
          />
        ) : null}
        {odoo ? (
          <DashboardKpi
            detail={t("dashboard.kpi.odooDetail", {
              failed: number(odoo.failed),
              retrying: number(odoo.retrying)
            })}
            href="/forms/odoo"
            icon={CloudCog}
            label={t("dashboard.kpi.odooSuccess")}
            tone="green"
            value={
              odoo.successRate === null
                ? t("common.values.unavailable")
                : number(odoo.successRate / 100, {
                    style: "percent",
                    maximumFractionDigits: 0
                  })
            }
          />
        ) : null}
        {media ? (
          <DashboardKpi
            detail={t("dashboard.kpi.imagesVideos", {
              images: number(media.images),
              videos: number(media.videos)
            })}
            href="/media"
            icon={ImagePlus}
            label={t("dashboard.kpi.mediaAssets")}
            tone="teal"
            value={number(media.total)}
          />
        ) : null}
      </section>

      <div className="dashboard-primary-grid">
        <DashboardActivityChart
          capabilities={data.capabilities}
          data={data.trend}
          onRangeChange={onRangeChange}
          range={range}
          refreshing={refreshing}
        />
        <DashboardAttentionQueue items={data.attention} />
      </div>

      <div className="dashboard-secondary-grid">
        <DashboardContentChart items={data.content} />
        <DashboardOperationalHealth data={data} />
      </div>

      <div className="dashboard-lower-grid">
        {data.capabilities.audit ? <DashboardRecentActivity items={data.recentActivity} /> : null}
        <DashboardQuickActions staff={staff} />
      </div>
    </div>
  );
}
