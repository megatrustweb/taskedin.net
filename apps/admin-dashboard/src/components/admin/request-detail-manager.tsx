"use client";

import { ListChecks } from "lucide-react";
import { useEffect, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { FormSubmission } from "../../lib/types";
import { BidiIsolate } from "../bidi-isolate";
import { Button, ErrorState, LinkButton, LoadingState, PageHeading } from "../ui";
import { DetailField } from "./detail-field";
import { requestTypeLabel } from "./forms-manager-helpers";
import { RequestStatusDialog, SyncBadges, WorkflowBadge } from "./request-inbox-status";
import styles from "./request-inbox-layout.module.css";

export function RequestDetailManager({ requestId }: Readonly<{ requestId: string }>) {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  if (!hasPermission(staff, "forms.read"))
    return <ErrorState message={t("common.errors.forbidden")} />;
  return (
    <RequestDetail
      key={`${staff?.id}/${requestId}`}
      requestId={requestId}
      canWrite={hasPermission(staff, "forms.write")}
    />
  );
}

function RequestDetail({
  requestId,
  canWrite
}: Readonly<{ requestId: string; canWrite: boolean }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [item, setItem] = useState<FormSubmission>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    void api
      .submission(requestId)
      .then((result) => {
        if (!active) return;
        if (result?.id === requestId) setItem(result);
        else setError(t("common.errors.notFound"));
      })
      .catch((cause: unknown) => {
        if (active) setError(localizeAdminError(cause, i18n, "forms.errors.loadDetail"));
      });
    return () => {
      active = false;
    };
  }, [api, i18n, t, requestId, attempt]);

  return (
    <div className={`pages-manager ${styles.detail}`}>
      <PageHeading
        description={t("forms.requestDetail.description")}
        title={t("forms.requestDetail.title")}
        actions={
          <>
            <LinkButton variant="secondary" href="/forms/requests">
              {t("forms.inbox.back")}
            </LinkButton>
            {canWrite && item && (
              <Button
                type="button"
                onClick={() => {
                  setSaved(false);
                  setEditing(true);
                }}
              >
                <ListChecks size={17} aria-hidden />
                {t("forms.inbox.changeStatus")}
              </Button>
            )}
          </>
        }
      />
      {error ? (
        <div className="row" role="alert">
          <ErrorState message={error} />
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setError(undefined);
              setAttempt((value) => value + 1);
            }}
          >
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : !item ? (
        <LoadingState label={t("forms.requestDetail.loading")} />
      ) : null}
      {saved && (
        <div className="notice success" role="status">
          {t("forms.requests.feedback.statusUpdated")}
        </div>
      )}
      {item && (
        <>
          <section className="panel stack">
            <div className="row between">
              <h2>
                <BidiIsolate kind="authored">
                  {item.requestType
                    ? requestTypeLabel(item.requestType, locale)
                    : t("forms.requests.values.typeUnavailable")}
                </BidiIsolate>
              </h2>
              <WorkflowBadge status={item.status} />
            </div>
            <div className="grid admin-detail-grid">
              <div className="card admin-detail-field admin-detail-field--wide">
                <strong>{t("forms.requestDetail.fields.message")}</strong>
                <p className="admin-detail-value--multiline">
                  <BidiIsolate kind="authored">
                    {item.message || t("forms.requestDetail.messageUnavailable")}
                  </BidiIsolate>
                </p>
              </div>
              <DetailField label={t("forms.requestDetail.fields.created")}>
                <time dateTime={item.createdAt}>
                  {i18n.date(item.createdAt, { dateStyle: "long", timeStyle: "short" })}
                </time>
              </DetailField>
              <DetailField label={t("forms.requestDetail.fields.odoo")}>
                <SyncBadges item={item} />
              </DetailField>
            </div>
          </section>
          <RequestContact item={item} />
          {canWrite && editing && (
            <RequestStatusDialog
              item={item}
              onClose={() => setEditing(false)}
              onSaved={(updated) => {
                setItem(updated);
                setEditing(false);
                setSaved(true);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function RequestContact({ item }: Readonly<{ item: FormSubmission }>) {
  const { t } = useAdminI18n();
  const location = [item.country, item.city].filter(Boolean).join(" / ");
  return (
    <section className="panel stack">
      <h2>{t("forms.requests.table.contact")}</h2>
      <div className="grid admin-detail-grid">
        <DetailField label={t("forms.requestDetail.fields.fullName")}>
          <BidiIsolate kind="authored">{item.fullName}</BidiIsolate>
        </DetailField>
        <DetailField label={t("forms.requestDetail.fields.company")}>
          <BidiIsolate kind="authored">
            {item.companyName || t("forms.requests.values.companyUnavailable")}
          </BidiIsolate>
        </DetailField>
        <DetailField label={t("forms.requestDetail.fields.email")}>
          <BidiIsolate kind="technical">{item.email}</BidiIsolate>
        </DetailField>
        <DetailField label={t("forms.requestDetail.fields.phone")}>
          {item.phone ? (
            <BidiIsolate kind="technical">{item.phone}</BidiIsolate>
          ) : (
            t("forms.requests.values.phoneUnavailable")
          )}
        </DetailField>
        <DetailField label={t("forms.requestDetail.fields.location")}>
          <BidiIsolate kind="authored">
            {location || t("forms.requests.values.locationUnavailable")}
          </BidiIsolate>
        </DetailField>
        <DetailField label={t("forms.requestDetail.fields.id")}>
          <BidiIsolate kind="technical">{item.id}</BidiIsolate>
        </DetailField>
      </div>
    </section>
  );
}
