"use client";

import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import type { ReactNode } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { usePageBreadcrumbs } from "./shell/page-breadcrumb-context";
import { GlobalTooltip } from "./global-tooltip";

export function PageHeading({
  title,
  description,
  actions
}: Readonly<{ title: string; description?: string; actions?: ReactNode }>) {
  const breadcrumbs = usePageBreadcrumbs();
  const { t } = useOptionalAdminI18n();

  return (
    <header className="admin-page-heading">
      <div className="admin-page-heading__identity">
        {breadcrumbs.length ? (
          <nav aria-label={t("common.page.breadcrumb")} className="admin-page-breadcrumbs">
            <ol>
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <li key={`${crumb.label}-${index}`}>
                    {index > 0 ? (
                      <ChevronRight
                        aria-hidden="true"
                        className="admin-breadcrumb-separator"
                        size={12}
                      />
                    ) : null}
                    {crumb.href && !isLast ? (
                      <Link href={crumb.href}>{crumb.label}</Link>
                    ) : (
                      <span aria-current={isLast ? "page" : undefined}>{crumb.label}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        ) : null}
        <div className="admin-page-heading__title">
          <h1>{title}</h1>
          {description ? (
            <GlobalTooltip content={description}>
              <span
                aria-label={t("common.page.usage", { description, title })}
                className="admin-page-heading__info"
                role="img"
                tabIndex={0}
              >
                <Info aria-hidden="true" size={16} />
              </span>
            </GlobalTooltip>
          ) : null}
        </div>
      </div>
      {actions ? <div className="admin-page-heading__actions">{actions}</div> : null}
    </header>
  );
}
