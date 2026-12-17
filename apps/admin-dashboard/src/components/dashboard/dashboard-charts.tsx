"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { DashboardOverview, DashboardRange } from "../../lib/types";
import { formatDashboardContentLabel, formatDashboardRange } from "./dashboard-config";
import { DashboardChartTooltip } from "./dashboard-chart-tooltip";

const chartWidth = 760;
const chartHeight = 250;
const chartPadding = { bottom: 34, left: 42, right: 18, top: 20 };

function chartPath(values: readonly number[], maxValue: number) {
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  return values
    .map((value, index) => {
      const x =
        chartPadding.left + (values.length === 1 ? 0 : (index / (values.length - 1)) * plotWidth);
      const y = chartPadding.top + plotHeight - (value / maxValue) * plotHeight;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

export function DashboardActivityChart({
  capabilities,
  data,
  range,
  refreshing,
  onRangeChange
}: Readonly<{
  capabilities: DashboardOverview["capabilities"];
  data: DashboardOverview["trend"];
  range: DashboardRange;
  refreshing: boolean;
  onRangeChange: (range: DashboardRange) => void;
}>) {
  const i18n = useOptionalAdminI18n();
  const { date, number, t } = i18n;
  const [activeIndex, setActiveIndex] = useState(Math.max(0, data.length - 1));
  useEffect(() => setActiveIndex(Math.max(0, data.length - 1)), [data]);

  const maxValue = Math.max(1, ...data.flatMap((item) => [item.activity, item.requests]));
  const activityPath = useMemo(
    () =>
      chartPath(
        data.map((item) => item.activity),
        maxValue
      ),
    [data, maxValue]
  );
  const requestPath = useMemo(
    () =>
      chartPath(
        data.map((item) => item.requests),
        maxValue
      ),
    [data, maxValue]
  );
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const active = data[activeIndex];
  const activeX =
    chartPadding.left + (data.length <= 1 ? 0 : (activeIndex / (data.length - 1)) * plotWidth);
  const labelStep = range === 7 ? 1 : range === 30 ? 5 : 15;
  const rangeLabel = formatDashboardRange(range, i18n);
  const formatChartDate = (value: string, withYear = false) =>
    date(`${value}T00:00:00.000Z`, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
      ...(withYear ? { year: "numeric" } : {})
    });

  function moveSelection(event: React.KeyboardEvent<SVGSVGElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(data.length - 1, current + 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(0, data.length - 1));
    }
  }

  function selectFromPointer(event: React.PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const viewBoxX = ((event.clientX - bounds.left) / bounds.width) * chartWidth;
    const ratio = Math.max(0, Math.min(1, (viewBoxX - chartPadding.left) / plotWidth));
    setActiveIndex(Math.round(ratio * Math.max(0, data.length - 1)));
  }

  return (
    <section className="dashboard-widget dashboard-widget--activity">
      <div className="dashboard-widget__heading">
        <div>
          <span className="dashboard-widget__eyebrow">{t("dashboard.activity.eyebrow")}</span>
          <h2>{t("dashboard.activity.title")}</h2>
          <p>{t("dashboard.activity.description")}</p>
        </div>
        <div
          aria-label={t("dashboard.range.label")}
          className="dashboard-range-control"
          role="group"
        >
          {([7, 30, 90] as DashboardRange[]).map((option) => (
            <button
              aria-pressed={range === option}
              disabled={refreshing}
              key={option}
              onClick={() => onRangeChange(option)}
              type="button"
            >
              {formatDashboardRange(option, i18n)}
            </button>
          ))}
        </div>
      </div>

      <div className="dashboard-chart-legend">
        {capabilities.audit ? (
          <span className="activity">{t("dashboard.activity.cms")}</span>
        ) : null}
        {capabilities.forms ? (
          <span className="requests">{t("dashboard.activity.serviceRequests")}</span>
        ) : null}
      </div>

      {capabilities.audit || capabilities.forms ? (
        <div className={`dashboard-chart-canvas${refreshing ? " is-refreshing" : ""}`}>
          <DashboardChartTooltip
            active={active}
            capabilities={capabilities}
            pointRatio={activeX / chartWidth}
          />
          <svg
            aria-label={t("dashboard.activity.aria", { range: rangeLabel })}
            onKeyDown={moveSelection}
            onPointerMove={selectFromPointer}
            role="img"
            tabIndex={0}
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = chartPadding.top + plotHeight - ratio * plotHeight;
              return (
                <g key={ratio}>
                  <line
                    className="dashboard-chart-gridline"
                    x1={chartPadding.left}
                    x2={chartWidth - chartPadding.right}
                    y1={y}
                    y2={y}
                  />
                  <text className="dashboard-chart-axis-label" x={chartPadding.left - 9} y={y + 4}>
                    {number(Math.round(maxValue * ratio))}
                  </text>
                </g>
              );
            })}
            {data.map((item, index) => {
              if (index % labelStep !== 0 && index !== data.length - 1) return null;
              const x =
                chartPadding.left +
                (data.length <= 1 ? 0 : (index / (data.length - 1)) * plotWidth);
              return (
                <text
                  className="dashboard-chart-axis-label dashboard-chart-axis-label--date"
                  key={item.date}
                  x={x}
                  y={chartHeight - 8}
                >
                  {formatChartDate(item.date)}
                </text>
              );
            })}
            <line
              className="dashboard-chart-cursor"
              x1={activeX}
              x2={activeX}
              y1={chartPadding.top}
              y2={chartPadding.top + plotHeight}
            />
            {capabilities.audit ? (
              <path
                className="dashboard-chart-line dashboard-chart-line--activity"
                d={activityPath}
              />
            ) : null}
            {capabilities.forms ? (
              <path
                className="dashboard-chart-line dashboard-chart-line--requests"
                d={requestPath}
              />
            ) : null}
            {capabilities.audit && active ? (
              <circle
                className="dashboard-chart-point dashboard-chart-point--activity"
                cx={activeX}
                cy={chartPadding.top + plotHeight - (active.activity / maxValue) * plotHeight}
                r="5"
              />
            ) : null}
            {capabilities.forms && active ? (
              <circle
                className="dashboard-chart-point dashboard-chart-point--requests"
                cx={activeX}
                cy={chartPadding.top + plotHeight - (active.requests / maxValue) * plotHeight}
                r="5"
              />
            ) : null}
          </svg>
        </div>
      ) : (
        <div className="dashboard-widget-empty">{t("dashboard.activity.restricted")}</div>
      )}
    </section>
  );
}

export function DashboardContentChart({
  items
}: Readonly<{ items: DashboardOverview["content"] }>) {
  const i18n = useOptionalAdminI18n();
  const { number, t } = i18n;

  return (
    <section className="dashboard-widget">
      <div className="dashboard-widget__heading">
        <div>
          <span className="dashboard-widget__eyebrow">{t("dashboard.content.eyebrow")}</span>
          <h2>{t("dashboard.content.title")}</h2>
          <p>{t("dashboard.content.description")}</p>
        </div>
      </div>
      {items.length ? (
        <div className="dashboard-status-chart">
          {items.map((item) => {
            const denominator = item.total || 1;
            const collection = formatDashboardContentLabel(item.key, i18n);
            return (
              <Link className="dashboard-status-row" href={item.href} key={item.key}>
                <div className="dashboard-status-row__label">
                  <strong>{collection}</strong>
                  <span>{t("dashboard.content.total", { count: number(item.total) })}</span>
                </div>
                <div
                  aria-label={t("dashboard.content.aria", {
                    archived: number(item.archived),
                    collection,
                    draft: number(item.draft),
                    published: number(item.published)
                  })}
                  className="dashboard-status-bar"
                  role="img"
                >
                  <span
                    className="published"
                    style={{ inlineSize: `${(item.published / denominator) * 100}%` }}
                  />
                  <span
                    className="draft"
                    style={{ inlineSize: `${(item.draft / denominator) * 100}%` }}
                  />
                  <span
                    className="archived"
                    style={{ inlineSize: `${(item.archived / denominator) * 100}%` }}
                  />
                </div>
                <span className="dashboard-status-row__metric">
                  {t("dashboard.content.live", { count: number(item.published) })}
                </span>
              </Link>
            );
          })}
          <div className="dashboard-status-legend">
            <span className="published">{t("dashboard.content.published")}</span>
            <span className="draft">{t("dashboard.content.draft")}</span>
            <span className="archived">{t("dashboard.content.archived")}</span>
          </div>
        </div>
      ) : (
        <div className="dashboard-widget-empty">{t("dashboard.content.empty")}</div>
      )}
    </section>
  );
}
