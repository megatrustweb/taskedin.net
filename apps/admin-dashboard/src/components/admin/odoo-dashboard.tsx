"use client";

import { odooLogStatusSchema } from "@taskedin/shared-types-validation";
import { useCallback } from "react";
import { OdooSummary } from "../../features/odoo/odoo-settings-fields";
import { useOdooRead } from "../../features/odoo/use-odoo-read";
import styles from "../../features/odoo/odoo.module.css";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import { Button, ErrorState, LinkButton, LoadingState, PageHeading } from "../ui";

export function OdooDashboard() {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const load = useCallback(() => Promise.all([api.odoo.logs(1, 1), api.odoo.settings()]), [api]);
  const { canRead, data, error, reload } = useOdooRead(load);
  if (!canRead) return <ErrorState message={t("common.errors.forbidden")} />;
  return (
    <div className={styles.page}>
      <PageHeading
        description={t("odoo.dashboard.description")}
        title={t("odoo.dashboard.title")}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={reload} disabled={!data && !error}>
              {t("odoo.refresh")}
            </Button>
            <LinkButton href="/odoo/settings">{t("odoo.settings.title")}</LinkButton>
          </>
        }
      />
      {error ? (
        <div role="alert">
          <ErrorState message={localizeAdminError(error, i18n, "odoo.errors.loadLogs")} />
        </div>
      ) : data ? (
        <>
          <OdooSummary saved={data[1]} />
          <section className="panel">
            <h2>{t("odoo.logs.title")}</h2>
            <div className={styles.counts}>
              {odooLogStatusSchema.options.map((status) => (
                <div className="card stack" key={status}>
                  <span>{formatAdminDomainLabel(`odooSyncStatus.${status}`, i18n)}</span>
                  <strong>{i18n.number(data[0].counts[status])}</strong>
                </div>
              ))}
            </div>
            <p className="muted">{t("odoo.dashboard.notice")}</p>
            <div className="actions">
              <LinkButton href="/odoo/logs">{t("odoo.logs.title")}</LinkButton>
              <LinkButton variant="secondary" href="/odoo/failed-queue">
                {t("odoo.logs.failedTitle")}
              </LinkButton>
            </div>
          </section>
        </>
      ) : (
        <div role="status">
          <LoadingState label={t("odoo.dashboard.loading")} />
        </div>
      )}
    </div>
  );
}
