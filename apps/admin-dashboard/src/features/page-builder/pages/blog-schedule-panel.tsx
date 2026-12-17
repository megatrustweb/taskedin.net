"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { Button, ErrorState, Field, TextInput } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import type { CmsPage } from "../../../lib/types";

export function localScheduleInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function BlogSchedulePanel({
  blocked,
  page,
  postId,
  refreshPage,
  onDirtyChange
}: Readonly<{
  blocked: boolean;
  page: CmsPage;
  postId: string;
  refreshPage: () => Promise<CmsPage>;
  onDirtyChange: (dirty: boolean) => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const id = useId();
  const initial = localScheduleInput(page.scheduledAt);
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string>();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dirty = value !== initial;
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!page.scheduledAt || blocked || dirty || busy) return;
    const due = Date.parse(page.scheduledAt);
    const timer = setInterval(() => {
      if (Date.now() >= due) void refreshPage().catch(() => undefined);
    }, 5_000);
    return () => clearInterval(timer);
  }, [page.scheduledAt, blocked, dirty, busy, refreshPage]);

  async function save(scheduledAt: string | null) {
    setBusy(true);
    setError(undefined);
    try {
      await api.scheduleBlogPost(postId, scheduledAt, page.version ?? 1);
      await refreshPage();
      setConfirmCancel(false);
    } catch (error: unknown) {
      setError(localizeAdminError(error, i18n, "content.editorial.scheduleError"));
    } finally {
      setBusy(false);
    }
  }

  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked || busy || !dirty) return;
    const date = new Date(value);
    if (
      !Number.isFinite(date.getTime()) ||
      date.getTime() <= Date.now() ||
      localScheduleInput(date.toISOString()) !== value
    ) {
      setError(t("content.editorial.futureRequired"));
      return;
    }
    void save(date.toISOString());
  }

  return (
    <form className="panel stack" onSubmit={schedule}>
      <h2>{t("content.editorial.scheduleTitle")}</h2>
      {page.scheduledAt && (
        <p className="notice" role="status">
          {t("content.editorial.scheduledFor", {
            date: new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone
            }).format(new Date(page.scheduledAt))
          })}
        </p>
      )}
      {blocked && <p className="notice">{t("content.editorial.saveBeforeScheduling")}</p>}
      {error && <ErrorState message={error} />}
      <Field
        htmlFor={id}
        label={t("content.blog.fields.scheduledAt")}
        hint={t("content.editorial.timeZone", { timeZone })}
      >
        <TextInput
          id={id}
          type="datetime-local"
          dir="ltr"
          value={value}
          disabled={blocked || busy}
          required
          onChange={(event) => setValue(event.target.value)}
        />
      </Field>
      <div className="actions">
        <Button type="submit" disabled={blocked || busy || !dirty || !value}>
          {t(page.scheduledAt ? "content.editorial.reschedule" : "content.editorial.schedule")}
        </Button>
        {page.scheduledAt && (
          <Button
            type="button"
            variant="secondary"
            disabled={blocked || busy}
            onClick={() => setConfirmCancel(true)}
          >
            {t("content.editorial.cancelSchedule")}
          </Button>
        )}
      </div>
      {confirmCancel && (
        <ConfirmationDialog
          title={t("content.editorial.cancelSchedule")}
          description={t("content.editorial.cancelDescription")}
          confirmLabel={t("content.editorial.cancelSchedule")}
          isBusy={busy}
          onCancel={() => setConfirmCancel(false)}
          onConfirm={() => void save(null)}
        />
      )}
    </form>
  );
}
