"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { DashboardOverview } from "../../lib/types";
import { resolveDashboardTooltipLeft } from "./dashboard-tooltip-position";
import styles from "./dashboard-chart-tooltip.module.css";

export function DashboardChartTooltip({
  active,
  capabilities,
  pointRatio
}: Readonly<{
  active: DashboardOverview["trend"][number] | undefined;
  capabilities: Pick<DashboardOverview["capabilities"], "audit" | "forms">;
  pointRatio: number;
}>) {
  const { date, number, t } = useOptionalAdminI18n();
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);

  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    const canvas = tooltip?.parentElement;
    if (!tooltip || !canvas) return;
    let active = true;
    const update = () => {
      if (!active) return;
      // Both measurements use layout CSS pixels, including when CSS zoom is active.
      setLeft(resolveDashboardTooltipLeft(pointRatio, canvas.clientWidth, tooltip.offsetWidth));
    };
    const observer = new ResizeObserver(update);
    observer.observe(canvas);
    observer.observe(tooltip);
    update();
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [pointRatio]);

  return (
    <div
      aria-hidden="true"
      className={`dashboard-chart-tooltip ${styles.tooltip}`}
      ref={tooltipRef}
      style={{ left }}
    >
      <strong>
        {active
          ? date(`${active.date}T00:00:00.000Z`, {
              day: "numeric",
              month: "short",
              timeZone: "UTC",
              year: "numeric"
            })
          : t("dashboard.activity.noData")}
      </strong>
      {capabilities.audit ? (
        <span>{t("dashboard.activity.tooltip.cms", { count: number(active?.activity ?? 0) })}</span>
      ) : null}
      {capabilities.forms ? (
        <span>
          {t("dashboard.activity.tooltip.requests", { count: number(active?.requests ?? 0) })}
        </span>
      ) : null}
    </div>
  );
}
