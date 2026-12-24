"use client";

import { Download, ShieldCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { AdminDialog } from "../admin-dialog";
import { Button, ErrorState } from "../ui";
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

export function RequestExportAction({
  onExportChange
}: Readonly<{ onExportChange: (exported: boolean) => void }>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const requested = useSearchParams().get("export") === "csv";
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [isGenerating, setIsGenerating] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function close() {
    if (requested) window.history.replaceState(null, "", "/forms/requests");
    setConfirming(false);
    setError(undefined);
  }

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
      onExportChange(true);
      close();
    } catch (exportError) {
      if (!task.signal.aborted)
        setError(localizeAdminError(exportError, i18n, "forms.errors.export"));
    } finally {
      pending.current = null;
      if (!task.signal.aborted) setIsGenerating(false);
    }
  }

  return (
    <>
      <Button
        disabled={isGenerating}
        aria-haspopup="dialog"
        onClick={() => {
          onExportChange(false);
          setConfirming(true);
        }}
        type="button"
      >
        <Download size={17} aria-hidden />
        {t("forms.inbox.export")}
      </Button>
      {(requested || confirming) && (
        <AdminDialog
          open
          title={t("forms.export.confirm")}
          description={t(
            hasPermission(staff, "quotes.read") ? "forms.export.all" : "forms.export.requestsOnly"
          )}
          isBusy={isGenerating}
          onClose={close}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                data-dialog-autofocus
                disabled={isGenerating}
                onClick={close}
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
          <div className="grid admin-detail-grid">
            <DetailField label={t("forms.export.details")}>{t("forms.export.person")}</DetailField>
            <DetailField label={t("forms.requestDetail.title")}>
              {t("forms.export.workflow")}
            </DetailField>
          </div>
          <div className="notice">
            <ShieldCheck size={17} aria-hidden /> {t("forms.export.privacy")}
          </div>
          {error && (
            <div role="alert">
              <ErrorState message={error} />
            </div>
          )}
        </AdminDialog>
      )}
    </>
  );
}
