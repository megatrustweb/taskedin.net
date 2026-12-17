"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenText,
  CheckCircle2,
  CircleAlert,
  Clock3,
  CloudCog,
  FilePlus2,
  FileText,
  ImagePlus,
  LayoutDashboard,
  ListTodo,
  Palette,
  PanelsTopLeft
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AuthenticatedStaff, DashboardOverview } from "../../lib/types";
import { BidiIsolate } from "../bidi-isolate";
import {
  formatDashboardAction,
  formatDashboardAttention,
  getDashboardQuickActions,
  isKnownDashboardAction
} from "./dashboard-config";

type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

const quickActionIcons: Record<string, IconComponent> = {
  branding: Palette,
  "manage-pricing": PanelsTopLeft,
  "new-blog-post": BookOpenText,
  "new-page": FilePlus2,
  "review-requests": ListTodo,
  "upload-media": ImagePlus
};

export function DashboardAttentionQueue({
  items
}: Readonly<{ items: DashboardOverview["attention"] }>) {
  const i18n = useOptionalAdminI18n();
  const { number, t } = i18n;

  return (
    <section className="dashboard-widget dashboard-widget--attention">
      <div className="dashboard-widget__heading">
        <div>
          <span className="dashboard-widget__eyebrow">{t("dashboard.attention.eyebrow")}</span>
          <h2>{t("dashboard.attention.title")}</h2>
          <p>{t("dashboard.attention.description")}</p>
        </div>
        <span className="dashboard-widget__count">{number(items.length)}</span>
      </div>
      {items.length ? (
        <div className="dashboard-attention-list">
          {items.map((item) => {
            const copy = formatDashboardAttention(item, i18n);
            const Icon =
              item.severity === "critical"
                ? CircleAlert
                : item.severity === "warning"
                  ? Clock3
                  : FileText;
            return (
              <Link
                className={`dashboard-attention-item ${item.severity}`}
                href={item.href}
                key={item.key}
              >
                <span className="dashboard-attention-item__icon">
                  <Icon aria-hidden size={18} />
                </span>
                <span>
                  <strong>{copy.title}</strong>
                  <small>{copy.description}</small>
                </span>
                <ArrowUpRight aria-hidden size={16} />
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="dashboard-success-state">
          <CheckCircle2 aria-hidden size={22} />
          <span>
            <strong>{t("dashboard.attention.empty.title")}</strong>
            <small>{t("dashboard.attention.empty.description")}</small>
          </span>
        </div>
      )}
    </section>
  );
}

export function DashboardRecentActivity({
  items
}: Readonly<{ items: DashboardOverview["recentActivity"] }>) {
  const i18n = useOptionalAdminI18n();
  const { date, t } = i18n;

  return (
    <section className="dashboard-widget dashboard-widget--recent">
      <div className="dashboard-widget__heading">
        <div>
          <span className="dashboard-widget__eyebrow">{t("dashboard.recent.eyebrow")}</span>
          <h2>{t("dashboard.recent.title")}</h2>
          <p>{t("dashboard.recent.description")}</p>
        </div>
        <Link className="dashboard-text-link" href="/administration/audit-trail">
          {t("dashboard.recent.viewAudit")}
        </Link>
      </div>
      {items.length ? (
        <ol className="dashboard-activity-list">
          {items.map((item) => (
            <li key={item.id}>
              <span className="dashboard-activity-list__mark">
                <LayoutDashboard aria-hidden size={15} />
              </span>
              <span className="dashboard-activity-list__copy">
                <strong>
                  {isKnownDashboardAction(item.action) ? (
                    formatDashboardAction(item.action, i18n)
                  ) : (
                    <BidiIsolate kind="technical">{item.action}</BidiIsolate>
                  )}
                </strong>
                <small>
                  <BidiIsolate kind="authored">
                    {item.actorDisplayName ?? t("dashboard.recent.system")}
                  </BidiIsolate>{" "}
                  · <BidiIsolate kind="technical">{item.entityType}</BidiIsolate>
                </small>
              </span>
              <time dateTime={item.createdAt}>
                {date(item.createdAt, {
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  month: "short"
                })}
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <div className="dashboard-widget-empty">{t("dashboard.recent.empty")}</div>
      )}
    </section>
  );
}

export function DashboardQuickActions({ staff }: Readonly<{ staff: AuthenticatedStaff | null }>) {
  const { t } = useOptionalAdminI18n();
  const actions = getDashboardQuickActions(staff?.permissions ?? []);
  if (!actions.length) return null;

  return (
    <section className="dashboard-widget dashboard-widget--quick-actions">
      <div className="dashboard-widget__heading">
        <div>
          <span className="dashboard-widget__eyebrow">{t("dashboard.quickActions.eyebrow")}</span>
          <h2>{t("dashboard.quickActions.title")}</h2>
          <p>{t("dashboard.quickActions.description")}</p>
        </div>
      </div>
      <div className="dashboard-quick-action-grid">
        {actions.map((action) => {
          const Icon = quickActionIcons[action.key] ?? CloudCog;
          return (
            <Link className="dashboard-quick-action" href={action.href} key={action.key}>
              <span>
                <Icon aria-hidden size={19} />
              </span>
              <span className="dashboard-quick-action__copy">
                <strong>{t(action.titleKey)}</strong>
                <small>{t(action.descriptionKey)}</small>
              </span>
              <ArrowUpRight aria-hidden size={16} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
