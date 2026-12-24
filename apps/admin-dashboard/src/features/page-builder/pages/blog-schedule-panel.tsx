"use client";

import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { EditorPanel } from "../../../components/editor-panel";
import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { Button, ErrorState } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import type { CmsPage } from "../../../lib/types";

export function BlogSchedulePanel({
  blocked,
  page,
  postId,
  refreshPage
}: Readonly<{
  blocked: boolean;
  page: CmsPage;
  postId: string;
  refreshPage: () => Promise<CmsPage>;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string>();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    if (!page.scheduledAt || blocked || busy) return;
    const due = Date.parse(page.scheduledAt);
    const timer = setInterval(() => {
      if (Date.now() >= due) void refreshPage().catch(() => undefined);
    }, 5_000);
    return () => clearInterval(timer);
  }, [page.scheduledAt, blocked, busy, refreshPage]);

  async function cancelSchedule() {
    if (blocked || busy || !page.scheduledAt) return;
    setBusy(true);
    setError(undefined);
    try {
      await api.scheduleBlogPost(postId, null, page.version ?? 1);
      await refreshPage();
      setConfirmCancel(false);
    } catch (error: unknown) {
      setError(localizeAdminError(error, i18n, "content.editorial.scheduleError"));
    } finally {
      setBusy(false);
    }
  }

  if (!page.scheduledAt) return null;

  return (
    <EditorPanel icon={CalendarClock} title={t("content.editorial.scheduleTitle")}>
      <div className="stack">
        <p className="notice" role="status">
          {t("content.editorial.scheduledFor", {
            date: new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone
            }).format(new Date(page.scheduledAt))
          })}
        </p>
        {blocked && <p className="notice">{t("content.editorial.saveBeforeCancel")}</p>}
        {error && <ErrorState message={error} />}
        <div className="actions">
          <Button
            type="button"
            variant="secondary"
            disabled={blocked || busy}
            onClick={() => setConfirmCancel(true)}
          >
            {t("content.editorial.cancelSchedule")}
          </Button>
        </div>
        {confirmCancel && (
          <ConfirmationDialog
            title={t("content.editorial.cancelSchedule")}
            description={t("content.editorial.cancelDescription")}
            confirmLabel={t("content.editorial.cancelSchedule")}
            isBusy={busy}
            onCancel={() => setConfirmCancel(false)}
            onConfirm={() => void cancelSchedule()}
          />
        )}
      </div>
    </EditorPanel>
  );
}
