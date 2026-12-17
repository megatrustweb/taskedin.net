"use client";

import { useState } from "react";
import type { OdooSettingsInput, OdooSettingsView } from "@taskedin/shared-types-validation";
import { BidiIsolate } from "../../components/bidi-isolate";
import { AdminContentSkeleton } from "../../components/shell/admin-content-skeleton";
import { Badge, Button, ErrorState, LinkButton, PageHeading } from "../../components/ui";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { settingsInput } from "./api";
import { MappingFields, OdooSummary, RoutingFields } from "./odoo-settings-fields";
import { useOdooRead } from "./use-odoo-read";
import styles from "./odoo.module.css";

type Variant = "settings" | "mapping";

export function OdooSettingsPage({ variant }: Readonly<{ variant: Variant }>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { data, error, canRead, reload } = useOdooRead(api.odoo.settings);
  if (!canRead) return <ErrorState message={t("common.errors.forbidden")} />;
  if (error)
    return (
      <div className="stack" role="alert">
        <ErrorState message={localizeAdminError(error, i18n, "odoo.errors.settings")} />
        <div>
          <Button type="button" onClick={reload}>
            {t("common.actions.retry")}
          </Button>
        </div>
      </div>
    );
  if (!data) return <AdminContentSkeleton variant="workspace" />;
  const canConfigure = hasPermission(staff, "odoo.configure");
  return (
    <SettingsEditor
      key={`${staff?.id}-${canConfigure}`}
      initial={data}
      variant={variant}
      canConfigure={canConfigure}
      reload={reload}
    />
  );
}

export function canSimulate(saved: OdooSettingsView, canConfigure: boolean, dirty: boolean) {
  return (
    canConfigure &&
    !dirty &&
    saved.mode === "SIMULATION" &&
    saved.enabled &&
    saved.routes.length > 0
  );
}

function SettingsEditor({
  initial,
  variant,
  canConfigure,
  reload
}: Readonly<{
  initial: OdooSettingsView;
  variant: Variant;
  canConfigure: boolean;
  reload: () => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(() => settingsInput(initial));
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [failure, setFailure] = useState<{ error: unknown; operation: "save" | "simulate" }>();
  const [receipt, setReceipt] = useState<{ queued: boolean; logId: string }>();
  const [justSaved, setJustSaved] = useState(false);
  const title = t(`odoo.${variant}.title`);
  const dirty = !sameEditorBaseline(form, settingsInput(saved));
  const navigation = useEditorNavigationGuard([{ id: "odoo-settings", label: title, dirty }]);
  const available = saved.mode === "SIMULATION";
  const stale = failure?.error instanceof ApiClientError && failure.error.status === 409;
  const canSave =
    canConfigure &&
    dirty &&
    !busy &&
    !stale &&
    (!form.enabled || (available && form.routes.length > 0));
  const testAllowed = !busy && !stale && canSimulate(saved, canConfigure, dirty);
  const routing = variant === "settings";
  const fields = {
    form,
    disabled: !canConfigure || Boolean(busy),
    onChange: (next: OdooSettingsInput) => {
      setForm(next);
      setJustSaved(false);
      setReceipt(undefined);
      if (!stale) setFailure(undefined);
    }
  };

  async function save() {
    if (!canSave) return;
    setFailure(undefined);
    setBusy("save");
    try {
      const result = await api.odoo.save(form);
      setSaved(result);
      setForm(settingsInput(result));
      setJustSaved(true);
    } catch (error) {
      setFailure({ error, operation: "save" });
    } finally {
      setBusy(null);
    }
  }

  async function simulate() {
    if (!testAllowed) return;
    setBusy("test");
    setFailure(undefined);
    setJustSaved(false);
    setReceipt(undefined);
    try {
      setReceipt(await api.odoo.simulate());
    } catch (error) {
      setFailure({ error, operation: "simulate" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.page}>
      <PageHeading
        title={title}
        description={t(`odoo.${variant}.description`)}
        actions={
          <>
            {dirty && <Badge tone="orange">{t("odoo.settings.dirty")}</Badge>}
            <LinkButton
              variant="secondary"
              href={routing ? "/odoo/field-mapping" : "/odoo/settings"}
            >
              {t(routing ? "odoo.mapping.title" : "odoo.settings.title")}
            </LinkButton>
            {canConfigure && (
              <Button type="button" disabled={!canSave} onClick={() => void save()}>
                {t(busy === "save" ? "common.actions.working" : "common.actions.save")}
              </Button>
            )}
          </>
        }
      />
      {!canConfigure && <div className="notice">{t("odoo.settings.readOnly")}</div>}
      {justSaved && (
        <div className="notice success" role="status">
          {t("odoo.settings.saved")}
        </div>
      )}
      {failure && (
        <div className="stack" role="alert">
          <ErrorState
            message={localizeAdminError(failure.error, i18n, `odoo.errors.${failure.operation}`)}
          />
          {stale && (
            <div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigation.requestNavigation(reload)}
              >
                {t("odoo.settings.reload")}
              </Button>
            </div>
          )}
        </div>
      )}
      <OdooSummary saved={saved} />
      <div className={styles.panels} aria-busy={Boolean(busy)}>
        {routing ? (
          <>
            <RoutingFields {...fields} available={available} />
            {canConfigure && (
              <section className="panel">
                <h2>{t("odoo.settings.test")}</h2>
                <p>{t("odoo.settings.testHint")}</p>
                {saved.routes[0] && (
                  <div className="row">
                    {t("odoo.settings.testRoute")}
                    <Badge>{t(`odoo.settings.route.${saved.routes[0]}`)}</Badge>
                  </div>
                )}
                <div className="actions">
                  <Button type="button" disabled={!testAllowed} onClick={() => void simulate()}>
                    {t(busy === "test" ? "common.actions.working" : "odoo.settings.test")}
                  </Button>
                  <LinkButton href="/odoo/logs" variant="secondary">
                    {t("odoo.logs.title")}
                  </LinkButton>
                </div>
                {receipt && (
                  <div role="status" className={receipt.queued ? "notice success" : "notice"}>
                    {t(receipt.queued ? "odoo.logs.feedback.queued" : "odoo.logs.feedback.pending")}
                    <div>
                      {t("odoo.logs.table.id")}{" "}
                      <BidiIsolate kind="technical">{receipt.logId}</BidiIsolate>
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          <MappingFields {...fields} />
        )}
      </div>
      {navigation.dialogProps && <UnsavedChangesDialog {...navigation.dialogProps} />}
    </div>
  );
}
