"use client";
import { useState, useRef, useEffect } from "react";
import { readRobotsPaths } from "@taskedin/shared-types-validation";
import { RefreshCcw, Save } from "lucide-react";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { Button, LoadingState } from "../../components/ui";
import { AdminDialog } from "../../components/admin-dialog";
import { useSiteSaved } from "../../components/shell/site-context";
import { useBrandingSaved } from "../../components/shell/branding-context";
import { ApiClientError } from "../../lib/api-client";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { GeneralTab } from "./general-tabs";
import { BrandingPanel } from "./branding-panel";
import { SitePanel } from "./site-panel";
import {
  generalPatch,
  invalidSiteSettings,
  requiresConfirmation,
  type EditorRecord
} from "./site-data";
import styles from "./general.module.css";

interface EditorProps {
  tab: Exclude<GeneralTab, "external-links">;
  title: string;
  canWrite: boolean;
}

function prepare(record: EditorRecord): EditorRecord {
  if (record.kind !== "robots") return record;
  const { robotsTxt } = record.value;
  return {
    ...record,
    value: { ...record.value, robotsTxt: readRobotsPaths(robotsTxt)?.join("\n") ?? robotsTxt }
  };
}

export function GeneralEditor(props: Readonly<EditorProps>) {
  const { api } = useAuth();
  const { t } = useAdminI18n();
  const [record, setRecord] = useState<EditorRecord>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const { tab } = props;
  const reload = () => {
    setRecord(undefined);
    setFailed(false);
    setRevision((n) => n + 1);
  };
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result: EditorRecord =
          tab === "branding"
            ? { kind: tab, value: await api.branding() }
            : { kind: tab, value: await api.siteSettings() };
        if (active) setRecord(prepare(result));
      } catch {
        if (active) setFailed(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [api, tab, revision]);
  if (failed)
    return (
      <div className="notice" role="alert">
        {t("general.unavailable")}{" "}
        <Button variant="secondary" onClick={reload}>
          {t("structure.retry")}
        </Button>
      </div>
    );
  if (!record)
    return (
      <LoadingState
        label={t(tab === "branding" ? "settings.branding.loading" : "settings.site.loading")}
      />
    );
  return <Editor {...props} initial={record} reload={reload} />;
}

function saveFailure(error: unknown): AdminMessageKey {
  if (!(error instanceof ApiClientError)) return "structure.failed";
  if (error.status === 409) return "structure.conflict";
  if (error.status === 403) return "common.errors.forbidden";
  if (error.status === 405) return "general.patchUnavailable";
  if (
    error.status === 400 &&
    typeof error.body === "object" &&
    error.body &&
    "code" in error.body
  ) {
    if (error.body.code === "LANDING_PAGE_UNAVAILABLE") return "general.expiredPage";
    if (error.body.code === "INVALID_SITE_ADDRESS") return "general.urlInvalid";
  }
  return "structure.failed";
}

function Editor({
  initial,
  canWrite,
  title,
  reload
}: Readonly<EditorProps & { initial: EditorRecord; reload: () => void }>) {
  const { api } = useAuth();
  const { t } = useAdminI18n();
  const siteSaved = useSiteSaved();
  const brandingSaved = useBrandingSaved();
  const [base, setBase] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState<AdminMessageKey>();
  const lock = useRef(false);
  const dirty = !sameEditorBaseline(base, draft);
  const guard = useEditorNavigationGuard([{ id: draft.kind, label: title, dirty }]);
  const update = (next: EditorRecord) => {
    if (canWrite && !lock.current) {
      setDraft(next);
      setNotice(undefined);
    }
  };
  async function save(confirmed = false) {
    if (!canWrite || !dirty || lock.current) return;
    const problem = invalidSiteSettings(draft);
    if (problem) {
      setNotice(problem);
      return;
    }
    if (!confirmed && requiresConfirmation(draft, base)) {
      setConfirm(true);
      return;
    }
    lock.current = true;
    setBusy(true);
    setConfirm(false);
    setNotice(undefined);
    try {
      const patch = generalPatch(draft, base);
      const saved: EditorRecord =
        draft.kind === "branding"
          ? { kind: draft.kind, value: await api.updateBranding(patch) }
          : { kind: draft.kind, value: await api.updateSiteSettings(patch) };
      if (saved.kind === "site") siteSaved?.(saved.value);
      else if (saved.kind === "branding") brandingSaved?.(saved.value);
      const latest = prepare(saved);
      setBase(latest);
      setDraft(latest);
      setNotice("structure.saved");
    } catch (err) {
      setNotice(saveFailure(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className={styles.topline}>
        <h2>{title}</h2>
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => guard.requestNavigation(reload)}
            disabled={busy}
          >
            <RefreshCcw size={15} aria-hidden />
            {t("structure.retry")}
          </Button>
          {canWrite ? (
            <Button type="submit" disabled={busy || !dirty}>
              <Save size={15} aria-hidden />
              {t(busy ? "structure.saving" : "structure.save")}
            </Button>
          ) : (
            <span className="muted">{t("structure.readOnly")}</span>
          )}
        </div>
      </div>
      {notice && (
        <div
          role={notice === "structure.saved" ? "status" : "alert"}
          className={notice === "structure.saved" ? "success" : "notice"}
        >
          {t(notice)}
        </div>
      )}
      <fieldset disabled={!canWrite || busy} aria-label={title} className={styles.layout}>
        {draft.kind === "branding" ? (
          <BrandingPanel
            saved={base.kind === "branding" ? base.value : draft.value}
            value={draft.value}
            change={(value) => update({ kind: "branding", value })}
          />
        ) : (
          <SitePanel
            disabled={!canWrite || busy}
            tab={draft.kind}
            value={draft.value}
            change={(value) => update({ kind: draft.kind, value })}
          />
        )}
      </fieldset>
      {guard.dialogProps && <UnsavedChangesDialog {...guard.dialogProps} />}
      <AdminDialog
        open={confirm}
        title={t("general.confirm")}
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setConfirm(false)}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="button" onClick={() => void save(true)}>
              {t("structure.save")}
            </Button>
          </>
        }
      >
        <p>{t("general.confirmImpact")}</p>
      </AdminDialog>
    </form>
  );
}
