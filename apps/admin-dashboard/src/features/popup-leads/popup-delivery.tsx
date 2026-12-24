import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { RepeatInfo } from "../odoo/repeat-info";
import type { PopupLeadRecord } from "./types";
import styles from "./popup-leads.module.css";

export function PopupDelivery({ lead }: Readonly<{ lead: PopupLeadRecord }>) {
  const i18n = useOptionalAdminI18n();
  const { t } = i18n;
  const status = lead.odooSyncStatus;
  if (status === undefined && !lead.repeatCount) return null;
  return (
    <div className={styles.stack}>
      {status !== undefined && (
        <small>
          {t("odoo.logs.system")} · {lead.odooSimulation && status && t("odoo.logs.simulation")}{" "}
          {status
            ? formatAdminDomainLabel(`odooSyncStatus.${status}`, i18n)
            : t("odoo.logs.notRouted")}
        </small>
      )}
      <RepeatInfo item={lead} />
    </div>
  );
}
