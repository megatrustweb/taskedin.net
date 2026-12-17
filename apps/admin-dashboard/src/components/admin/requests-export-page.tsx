"use client";

import { Download, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { AdminDialog } from "../admin-dialog";
import { Button, ErrorState, LinkButton, PageHeading } from "../ui";
import { DetailField } from "./detail-field";

function downloadCsv(csv: string) {
  // Include a UTF-8 signature so spreadsheets detect the Arabic column values.
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `taskedin-service-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function RequestsExportPage() {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  if (!hasPermission(staff, "forms.read") || !hasPermission(staff, "forms.export"))
    return <ErrorState message={t("common.errors.forbidden")} />;
  return <RequestExport key={staff?.id} />;
}

function RequestExport() {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [confirming, setConfirming] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [error, setError] = useState<string>();
  const [isGenerating, setIsGenerating] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function generate() {
    if (pending.current) return;
    const task = new AbortController();
    pending.current = task;
    setError(undefined);
    setIsGenerating(true);
    try {
      const csv = await api.exportSubmissionsCsv(task.signal);
      if (task.signal.aborted) return;
      downloadCsv(csv);
      setGenerated(true);
      setConfirming(false);
    } catch (exportError) {
      if (!task.signal.aborted)
        setError(localizeAdminError(exportError, i18n, "forms.errors.export"));
    } finally {
      pending.current = null;
      if (!task.signal.aborted) setIsGenerating(false);
    }
  }

  return (
    <div className="pages-manager">
      <PageHeading
        description={t("forms.export.description")}
        title={t("forms.export.title")}
        actions={
          <>
            <LinkButton variant="secondary" href="/forms/requests">
              {t("forms.inbox.back")}
            </LinkButton>
            <Button
              disabled={isGenerating}
              onClick={() => {
                setGenerated(false);
                setError(undefined);
                setConfirming(true);
              }}
              type="button"
            >
              <Download aria-hidden size={17} />
              {t("forms.export.generate")}
            </Button>
          </>
        }
      />
      {generated && (
        <div className="notice success" role="status">
          {t("forms.export.generated")}
        </div>
      )}
      <section className="panel stack">
        <div className="row">
          <FileSpreadsheet size={22} aria-hidden />
          <h2>{t("forms.export.scope")}</h2>
        </div>
        <p>{t("forms.export.all")}</p>
        <div className="grid admin-detail-grid">
          <DetailField label={t("forms.export.details")}>{t("forms.export.person")}</DetailField>
          <DetailField label={t("forms.requestDetail.title")}>
            {t("forms.export.workflow")}
          </DetailField>
        </div>
        <div className="notice">
          <ShieldCheck size={17} aria-hidden /> {t("forms.export.privacy")}
        </div>
      </section>
      {confirming && (
        <AdminDialog
          open
          title={t("forms.export.confirm")}
          description={t("forms.export.all")}
          isBusy={isGenerating}
          onClose={() => setConfirming(false)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                data-dialog-autofocus
                disabled={isGenerating}
                onClick={() => setConfirming(false)}
              >
                {t("common.actions.cancel")}
              </Button>
              <Button type="button" disabled={isGenerating} onClick={() => void generate()}>
                <Download aria-hidden size={17} />
                {t(isGenerating ? "forms.export.generating" : "forms.export.generate")}
              </Button>
            </>
          }
        >
          <p>{t("forms.export.privacy")}</p>
          {error && (
            <div role="alert">
              <ErrorState message={error} />
            </div>
          )}
        </AdminDialog>
      )}
    </div>
  );
}
