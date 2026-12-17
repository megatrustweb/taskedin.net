"use client";

import type { AdminAuditDetail } from "@taskedin/shared-types-validation";

import { AdminDialog } from "../../../components/admin-dialog";
import { BidiIsolate } from "../../../components/bidi-isolate";
import { Button, ErrorState } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  auditActionLabel,
  auditChangedFieldLabel,
  auditEntityLabel,
  auditPermissionLabel,
  auditStatusLabel,
  type AuditLabel
} from "./audit-labels";
import styles from "./audit.module.css";

const metadataLabelKeys = {
  needsReview: "administration.audit.metadata.review",
  errorCode: "administration.audit.metadata.code",
  expectedVersion: "administration.audit.metadata.expectedVersion",
  finalVersion: "administration.audit.metadata.finalVersion",
  changedFields: "administration.audit.metadata.changedFields",
  addedPermissionKeys: "administration.audit.metadata.addedPermissionKeys",
  removedPermissionKeys: "administration.audit.metadata.removedPermissionKeys",
  previousRoleId: "administration.audit.metadata.previousRoleId",
  nextRoleId: "administration.audit.metadata.nextRoleId",
  fromStatus: "administration.audit.metadata.fromStatus",
  toStatus: "administration.audit.metadata.toStatus",
  affectedCount: "administration.audit.metadata.affectedCount"
} as const;

function LocalizedAuditLabel({ label }: Readonly<{ label: AuditLabel }>) {
  return label.known ? <>{label.text}</> : <BidiIsolate kind="technical">{label.text}</BidiIsolate>;
}

function MetadataValue({
  field,
  value,
  i18n
}: Readonly<{
  field: keyof typeof metadataLabelKeys;
  value: unknown;
  i18n: ReturnType<typeof useAdminI18n>;
}>) {
  if (Array.isArray(value)) {
    const labels = value.map((item) => {
      const technical = String(item);
      return field === "changedFields"
        ? auditChangedFieldLabel(technical, i18n)
        : auditPermissionLabel(technical, i18n);
    });
    return labels.map((label, index) => (
      <span key={`${label.text}-${index}`}>
        {index ? (i18n.locale === "ar" ? "، " : ", ") : null}
        <LocalizedAuditLabel label={label} />
      </span>
    ));
  }
  if ((field === "fromStatus" || field === "toStatus") && typeof value === "string") {
    return <LocalizedAuditLabel label={auditStatusLabel(value, i18n)} />;
  }
  if (typeof value === "number") return i18n.number(value);
  if (typeof value === "boolean")
    return i18n.t(value ? "administration.audit.metadata.yes" : "administration.audit.metadata.no");
  if (typeof value === "string") return <BidiIsolate kind="technical">{value}</BidiIsolate>;
  return "—";
}

export function AuditDetailDialog({
  detail,
  error,
  isLoading,
  onClose,
  open
}: Readonly<{
  detail: AdminAuditDetail | null;
  error: string | null;
  isLoading: boolean;
  onClose: () => void;
  open: boolean;
}>) {
  const i18n = useAdminI18n();
  const { date, t } = i18n;
  return (
    <AdminDialog
      footer={
        <Button onClick={onClose} type="button" variant="secondary">
          {t("common.actions.close")}
        </Button>
      }
      onClose={onClose}
      open={open}
      size="large"
      title={t("administration.audit.detail.title")}
    >
      {isLoading ? (
        <div className={styles.dialogState}>{t("administration.audit.detail.loading")}</div>
      ) : error ? (
        <div className={styles.dialogState}>
          <ErrorState message={error} />
        </div>
      ) : detail ? (
        <>
          <section className={styles.lead}>
            <strong>
              <LocalizedAuditLabel label={auditActionLabel(detail.action, i18n)} />
            </strong>
            <code dir="ltr">{detail.action}</code>
          </section>
          <dl className={styles.detailGrid}>
            <div>
              <dt>{t("administration.audit.time")}</dt>
              <dd>
                <time dateTime={detail.createdAt}>{date(detail.createdAt)}</time>
              </dd>
            </div>
            <div>
              <dt>{t("administration.audit.actor")}</dt>
              <dd>
                {detail.actor ? (
                  <BidiIsolate kind="authored">{detail.actor.displayName}</BidiIsolate>
                ) : (
                  t("administration.audit.system")
                )}
              </dd>
            </div>
            <div>
              <dt>{t("administration.audit.detail.actorId")}</dt>
              <dd>
                <code dir="ltr">{detail.actor?.id ?? "—"}</code>
              </dd>
            </div>
            <div>
              <dt>{t("administration.audit.entity")}</dt>
              <dd>
                <LocalizedAuditLabel label={auditEntityLabel(detail.entityType, i18n)} />
              </dd>
            </div>
            <div>
              <dt>{t("administration.audit.entityId")}</dt>
              <dd>
                <code dir="ltr">{detail.entityId}</code>
              </dd>
            </div>
            <div>
              <dt>{t("administration.audit.detail.eventId")}</dt>
              <dd>
                <code dir="ltr">{detail.id}</code>
              </dd>
            </div>
          </dl>
          <section className={styles.metadata}>
            <h3>{t("administration.audit.detail.changes")}</h3>
            {Object.keys(detail.metadata).length ? (
              <ul className={styles.metadataList}>
                {(
                  Object.entries(detail.metadata) as Array<
                    [keyof typeof metadataLabelKeys, unknown]
                  >
                ).map(([key, value]) => (
                  <li key={key}>
                    <strong>{t(metadataLabelKeys[key])}</strong>
                    <span>
                      <MetadataValue field={key} i18n={i18n} value={value} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>{t("administration.audit.detail.noMetadata")}</p>
            )}
          </section>
        </>
      ) : null}
    </AdminDialog>
  );
}
