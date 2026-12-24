"use client";

import { useState } from "react";
import { RepeatInfo } from "../../features/odoo/repeat-info";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { AdminTranslator } from "../../i18n/translator";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { FormSubmission, RequestStatus } from "../../lib/types";
import { AdminDialog } from "../admin-dialog";
import { BidiIsolate } from "../bidi-isolate";
import { Badge, Button, ErrorState, Field, SelectInput } from "../ui";
import { odooStatusDomainLabel, requestStatusDomainLabel } from "./workflow-status";
import styles from "./request-inbox-layout.module.css";

const statuses: readonly RequestStatus[] = ["NEW", "IN_PROGRESS", "RESOLVED"];

export function RequestStatusOptions() {
  const i18n = useAdminI18n();
  return statuses.map((status) => (
    <option key={status} value={status}>
      {formatAdminDomainLabel(requestStatusDomainLabel(status), i18n)}
    </option>
  ));
}

export function WorkflowBadge({ status }: Readonly<{ status: RequestStatus }>) {
  const i18n = useAdminI18n();
  return (
    <Badge tone={status === "RESOLVED" ? "green" : status === "NEW" ? "orange" : "neutral"}>
      {formatAdminDomainLabel(requestStatusDomainLabel(status), i18n)}
    </Badge>
  );
}

export function syncLabel(status: string, i18n: AdminTranslator) {
  const label = odooStatusDomainLabel(status);
  return label ? formatAdminDomainLabel(label, i18n) : status;
}

export function SyncBadges({ item }: Readonly<{ item: FormSubmission }>) {
  const i18n = useAdminI18n();
  const status = item.odooSyncStatus;
  return (
    <div className={styles.sync}>
      {item.odooSimulation && <Badge>{i18n.t("odoo.logs.simulation")}</Badge>}
      <Badge
        tone={
          status === "FAILED"
            ? "orange"
            : status === "SUCCESS" && !item.odooSimulation
              ? "green"
              : "neutral"
        }
      >
        <BidiIsolate kind="authored">{syncLabel(status, i18n)}</BidiIsolate>
      </Badge>
      <RepeatInfo item={item} />
    </div>
  );
}

export function RequestStatusDialog({
  item,
  onClose,
  onSaved
}: Readonly<{
  item: FormSubmission;
  onClose: () => void;
  onSaved: (updated: FormSubmission) => void;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { api, staff } = useAuth();
  const [next, setNext] = useState(item.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const canSave = hasPermission(staff, "forms.write") && !saving && next !== item.status;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(undefined);
    try {
      const updated = await api.updateSubmissionStatus(item.id, next);
      // The status endpoint returns the submission without its request type relation.
      onSaved({ ...item, ...updated, requestType: item.requestType });
    } catch (cause) {
      setError(localizeAdminError(cause, i18n, "forms.errors.updateStatus"));
      setSaving(false);
    }
  }

  return (
    <AdminDialog
      open
      title={t("forms.inbox.changeStatus")}
      description={t("forms.inbox.confirmBody")}
      isBusy={saving}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="button" disabled={!canSave} onClick={() => void save()}>
            {saving ? t("common.actions.working") : t("common.actions.save")}
          </Button>
        </>
      }
    >
      <div className={`stack ${styles.detail}`}>
        <div className="row between">
          <strong>
            <BidiIsolate kind="authored">{item.fullName}</BidiIsolate>
          </strong>
          <WorkflowBadge status={item.status} />
        </div>
        <BidiIsolate className="muted" kind="technical">
          {item.id}
        </BidiIsolate>
        <Field label={t("forms.inbox.newStatus")}>
          <SelectInput
            data-dialog-autofocus
            disabled={saving}
            value={next}
            onChange={(event) => {
              setNext(event.target.value as RequestStatus);
              setError(undefined);
            }}
          >
            <RequestStatusOptions />
          </SelectInput>
        </Field>
        {error ? (
          <div role="alert">
            <ErrorState message={error} />
          </div>
        ) : null}
      </div>
    </AdminDialog>
  );
}
