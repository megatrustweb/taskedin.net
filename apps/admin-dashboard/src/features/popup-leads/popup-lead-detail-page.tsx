"use client";

import Link from "next/link";
import { PopupDelivery } from "./popup-delivery";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { BidiUrl } from "../../components/bidi-isolate";
import { AdminContentSkeleton } from "../../components/shell/admin-content-skeleton";
import { useSnackbar } from "../../components/snackbar-provider";
import { Badge, Button, ErrorState, Field, PageHeading, SelectInput } from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import styles from "./popup-leads.module.css";
import type { PopupLeadRecord, PopupLeadStatus } from "./types";

const statuses: PopupLeadStatus[] = ["NEW", "IN_PROGRESS", "RESOLVED"];

function isPopupLeadConflict(reason: unknown) {
  return (
    reason instanceof ApiClientError &&
    reason.status === 409 &&
    typeof reason.body === "object" &&
    reason.body !== null &&
    "code" in reason.body &&
    reason.body.code === "POPUP_LEAD_CONFLICT"
  );
}

function DetailItem({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className={styles.detailItem}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function StatusBadge({ status }: Readonly<{ status: PopupLeadStatus }>) {
  const i18n = useOptionalAdminI18n();
  return (
    <Badge tone={status === "RESOLVED" ? "green" : status === "IN_PROGRESS" ? "orange" : "neutral"}>
      {formatAdminDomainLabel(`status.${status}` as AdminDomainLabel, i18n)}
    </Badge>
  );
}

export function PopupLeadDetailPage({ leadId }: Readonly<{ leadId: string }>) {
  const { api, staff } = useAuth();
  const i18n = useOptionalAdminI18n();
  const { date, number, t } = i18n;
  const { notify } = useSnackbar();
  const [lead, setLead] = useState<PopupLeadRecord | null>(null);
  const [status, setStatus] = useState<PopupLeadStatus>("NEW");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canRead = hasPermission(staff, "popup_leads.read");
  const canWrite = hasPermission(staff, "popup_leads.write");

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.popupLeads
      .get(leadId)
      .then((result) => {
        if (!active) return;
        setLead(result);
        setStatus(result.status);
      })
      .catch(() => {
        if (active) setError(t("popupLeads.errors.loadDetail"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, leadId, t]);

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lead || !canWrite || status === lead.status) return;
    setIsSaving(true);
    setError(null);
    try {
      const result = await api.popupLeads.updateStatus(lead.id, {
        status,
        expectedVersion: lead.version
      });
      setLead(result);
      setStatus(result.status);
      notify({ title: t("popupLeads.feedback.statusUpdated"), tone: "success" });
    } catch (reason) {
      if (isPopupLeadConflict(reason)) {
        try {
          const latest = await api.popupLeads.get(lead.id);
          setLead(latest);
          setStatus(latest.status);
          setError(t("popupLeads.errors.reloaded"));
        } catch {
          setError(t("popupLeads.errors.changed"));
        }
      } else {
        setError(t("popupLeads.errors.update"));
      }
    } finally {
      setIsSaving(false);
    }
  }

  if (!canRead) return <ErrorState message={t("popupLeads.errors.forbidden")} />;
  if (isLoading) return <AdminContentSkeleton variant="template-editor" />;
  if (!lead) return <ErrorState message={error ?? t("popupLeads.errors.notFound")} />;

  return (
    <div className={styles.page}>
      <PageHeading
        actions={<StatusBadge status={lead.status} />}
        description={t("popupLeads.detail.description")}
        title={t("popupLeads.detail.title")}
      />
      <Link className={styles.backLink} href="/popups/leads">
        {t("popupLeads.detail.back")}
      </Link>
      {error ? <ErrorState message={error} /> : null}
      <div className={styles.detailLayout}>
        <section className={`panel ${styles.section}`}>
          <h2>{t("popupLeads.detail.contactDetails")}</h2>
          <dl className={styles.detailGrid}>
            <DetailItem label={t("popups.lead.label.firstName")}>{lead.firstName}</DetailItem>
            <DetailItem label={t("popups.lead.label.lastName")}>{lead.lastName}</DetailItem>
            <DetailItem label={t("popups.lead.label.phone")}>
              <a href={`tel:${lead.phone}`}>{lead.phone}</a>
            </DetailItem>
            <DetailItem label={t("popups.lead.label.email")}>
              <a href={`mailto:${lead.email}`}>{lead.email}</a>
            </DetailItem>
            <DetailItem label={t("popups.lead.label.companyName")}>{lead.companyName}</DetailItem>
            <DetailItem label={t("popups.lead.label.role")}>{lead.role}</DetailItem>
          </dl>
        </section>
        <aside className={`panel ${styles.section}`}>
          <h2>{t("popupLeads.detail.workflow")}</h2>
          <PopupDelivery lead={lead} />
          {canWrite ? (
            <form className={styles.statusForm} onSubmit={updateStatus}>
              <Field htmlFor="popup-lead-status" label={t("popupLeads.filters.status")}>
                <SelectInput
                  id="popup-lead-status"
                  onChange={(event) => setStatus(event.target.value as PopupLeadStatus)}
                  value={status}
                >
                  {statuses.map((option) => (
                    <option key={option} value={option}>
                      {formatAdminDomainLabel(`status.${option}` as AdminDomainLabel, i18n)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Button disabled={isSaving || status === lead.status} type="submit">
                {isSaving ? t("popups.form.saving") : t("popupLeads.actions.updateStatus")}
              </Button>
            </form>
          ) : (
            <p className="muted">{t("popupLeads.detail.statusPermission")}</p>
          )}
        </aside>
        <section className={`panel ${styles.section} ${styles.fullWidth}`}>
          <h2>{t("popupLeads.detail.submissionContext")}</h2>
          <dl className={styles.detailGrid}>
            <DetailItem label={t("popupLeads.detail.campaignEnglish")}>
              {lead.popupCampaignId ? (
                <Link href={`/popups/${lead.popupCampaignId}`}>{lead.campaignNameEn}</Link>
              ) : (
                lead.campaignNameEn
              )}
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.campaignArabic")}>
              <span dir="rtl" lang="ar">
                {lead.campaignNameAr}
              </span>
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.campaignRevision")}>
              {number(lead.campaignPublicRevision)}
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.page")}>
              {lead.pageId ? (
                <Link href={`/pages/${lead.pageId}`}>
                  <BidiUrl>{lead.pagePath}</BidiUrl>
                </Link>
              ) : (
                <BidiUrl>{lead.pagePath}</BidiUrl>
              )}
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.language")}>
              {t(
                lead.language === "AR"
                  ? "common.localized.language.arabic"
                  : "common.localized.language.english"
              )}
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.created")}>
              <time dateTime={lead.createdAt}>
                {date(lead.createdAt, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })}
              </time>
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.updated")}>
              <time dateTime={lead.updatedAt}>
                {date(lead.updatedAt, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })}
              </time>
            </DetailItem>
            <DetailItem label={t("popupLeads.detail.recordId")}>{lead.id}</DetailItem>
            <DetailItem label={t("popupLeads.detail.recordVersion")}>
              {number(lead.version)}
            </DetailItem>
          </dl>
        </section>
      </div>
    </div>
  );
}
