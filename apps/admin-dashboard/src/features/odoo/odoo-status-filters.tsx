import { odooLogStatusSchema, type OdooLogPage } from "@taskedin/shared-types-validation";
import { Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { LogStatus } from "./api";
import styles from "./odoo.module.css";

export function OdooStatusFilters({
  counts,
  status,
  disabled,
  onChange
}: Readonly<{
  counts?: OdooLogPage["counts"];
  status?: LogStatus;
  disabled: boolean;
  onChange: (status?: LogStatus) => void;
}>) {
  const i18n = useOptionalAdminI18n();
  const { t, number } = i18n;
  const total = counts && Object.values(counts).reduce((sum, count) => sum + count, 0);
  return (
    <div className={styles.filters}>
      <div className={styles.counts} role="group" aria-label={t("odoo.logs.table.status")}>
        {[undefined, ...odooLogStatusSchema.options].map((value) => {
          const count = value ? counts?.[value] : total;
          return (
            <Button
              key={value ?? "all"}
              type="button"
              variant="secondary"
              disabled={disabled}
              aria-pressed={status === value}
              onClick={() => onChange(value)}
            >
              <span>
                {value
                  ? formatAdminDomainLabel(`odooSyncStatus.${value}`, i18n)
                  : t("odoo.logs.all")}
              </span>
              <strong>{count === undefined ? "—" : number(count)}</strong>
            </Button>
          );
        })}
      </div>
      <div className="row between">
        <span className="muted">{t("odoo.dashboard.notice")}</span>
        <strong role="status">
          {counts && i18n.plural("odoo.logs.count", status ? counts[status] : (total ?? 0))}
        </strong>
      </div>
    </div>
  );
}
