import { isOdooErrorCode, type OdooLogView } from "@taskedin/shared-types-validation";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Badge } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { RepeatInfo } from "./repeat-info";
import styles from "./odoo-logs-table.module.css";

export function LogStatusBadge({ log }: Readonly<{ log: OdooLogView }>) {
  const i18n = useOptionalAdminI18n();
  return (
    <Badge
      tone={log.status === "SUCCESS" ? "green" : log.status === "FAILED" ? "orange" : "neutral"}
    >
      {formatAdminDomainLabel(`odooSyncStatus.${log.status}`, i18n)}
    </Badge>
  );
}

export function LogResult({ log }: Readonly<{ log: OdooLogView }>) {
  const { t, date } = useOptionalAdminI18n();
  const time = (value: string) => (
    <time dateTime={value}>{date(value, { dateStyle: "medium", timeStyle: "short" })}</time>
  );
  const verified = log.live && log.verifiedAt;
  return (
    <div className={styles.cell}>
      {log.needsReview && <strong>{t("odoo.logs.review")}</strong>}
      {log.lastError && (
        <span>
          {t(
            isOdooErrorCode(log.lastError)
              ? `odoo.logs.error.${log.lastError}`
              : "odoo.logs.table.failed"
          )}
        </span>
      )}
      {log.externalRecordId && (
        <span>
          {t("odoo.logs.table.record")}{" "}
          <BidiIsolate kind="technical">{log.externalRecordId}</BidiIsolate>
        </span>
      )}
      {verified ? (
        <span>
          {t("odoo.logs.verified")} {time(verified)}
        </span>
      ) : (
        log.live && log.externalRecordId && <span>{t("odoo.logs.unverified")}</span>
      )}
      {log.retryAt && (
        <span>
          {t("odoo.logs.table.next")} {time(log.retryAt)}
        </span>
      )}
      <RepeatInfo item={log} />
      {!log.needsReview &&
        !log.lastError &&
        !log.retryAt &&
        !log.externalRecordId &&
        !verified &&
        !log.repeatCount &&
        "—"}
    </div>
  );
}

export function LogOutcome({ log }: Readonly<{ log: OdooLogView }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div
      className={
        log.verifiedAt && !log.needsReview && log.status === "SUCCESS" ? "notice success" : "notice"
      }
      role="status"
    >
      <div className={styles.cell}>
        <LogStatusBadge log={log} />
        <span>
          {t("odoo.logs.table.id")} <BidiIsolate kind="technical">{log.id}</BidiIsolate>
        </span>
        <LogResult log={log} />
        {!log.verifiedAt && <span>{t("odoo.logs.noVerification")}</span>}
      </div>
    </div>
  );
}
