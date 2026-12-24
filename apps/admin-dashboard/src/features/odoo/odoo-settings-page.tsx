"use client";

import { Logs, Plug, Repeat2, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import {
  odooSettingsInputSchema,
  type OdooSettingsInput,
  type OdooSettingsView
} from "@taskedin/shared-types-validation";
import { AdminSectionTabs } from "../../components/admin-section-tabs";
import { SimulationSettings } from "./simulation-settings";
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
import { Confirm, type Proof } from "../system/access/shared";
import { settingsInput } from "./api";
import { CampaignSettings } from "./campaign-settings";
import { DeliverySettings } from "./delivery-settings";
import { OdooConnectionPanel } from "./odoo-connection-panel";
import {
  MappingFields,
  OdooSummary,
  RoutingFields,
  StandardLeadFields
} from "./odoo-settings-fields";
import { useOdooRead } from "./use-odoo-read";
import { useOdooError } from "./use-odoo-error";
import styles from "./odoo.module.css";

type Section = "policy" | "connection" | "delivery";

export function OdooSettingsPage() {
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
      key={`${staff?.id}-${staff?.permissions
        .filter((entry) => entry.startsWith("odoo."))
        .sort()
        .join(",")}`}
      initial={data}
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
  canConfigure,
  reload
}: Readonly<{
  initial: OdooSettingsView;
  canConfigure: boolean;
  reload: () => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [saved, setSaved] = useState(initial);
  const resolveError = useOdooError();
  const query = useSearchParams();
  const requested = query.get("section");
  const [section, setSection] = useState<Section>(
    requested === "connection" || requested === "delivery" ? requested : "policy"
  );
  const [confirming, setConfirming] = useState(false);
  const onLiveActiveChange = useCallback((liveActive: boolean) => {
    setSaved((current) => ({ ...current, liveActive }));
  }, []);
  const [form, setForm] = useState(() => settingsInput(initial));
  const [limited, setLimited] = useState(Boolean(initial.popupCampaignIds?.length));
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [failure, setFailure] = useState<{ error: unknown; operation: "save" | "simulate" }>();
  const [receipt, setReceipt] = useState<{ queued: boolean; logId: string }>();
  const [justSaved, setJustSaved] = useState(false);
  const title = t("odoo.settings.title");
  const popups = form.routes.includes("popup_lead");
  const missingCampaigns = limited && popups && !form.popupCampaignIds?.length;
  const dirty = missingCampaigns || !sameEditorBaseline(form, settingsInput(saved));
  const navigation = useEditorNavigationGuard([{ id: "odoo-settings", label: title, dirty }]);
  const available = saved.mode === "SIMULATION";
  const liveActive = saved.mode === "LIVE" && saved.liveActive === true;
  const stale = failure?.error instanceof ApiClientError && failure.error.status === 409;
  const canSave =
    canConfigure &&
    dirty &&
    !busy &&
    !stale &&
    !missingCampaigns &&
    odooSettingsInputSchema.safeParse(form).success &&
    (!liveActive || form.routes.length > 0) &&
    (!form.enabled || (available && form.routes.length > 0));
  const testAllowed = !busy && !stale && canSimulate(saved, canConfigure, dirty);
  const live = saved.mode === "LIVE";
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

  async function save(proof?: Proof) {
    if (!canSave || live !== Boolean(proof)) return;
    setFailure(undefined);
    setBusy("save");
    try {
      const result = await api.odoo.save(popups ? form : { ...form, popupCampaignIds: [] }, proof);
      setSaved(result);
      setForm(settingsInput(result));
      setLimited(Boolean(result.popupCampaignIds?.length));
      setJustSaved(true);
    } catch (error) {
      const body = error instanceof ApiClientError ? error.body : null;
      const incompatible =
        body &&
        typeof body === "object" &&
        "code" in body &&
        body.code === "ODOO_MAPPING_INCOMPATIBLE";
      if (proof && !incompatible && !(error instanceof ApiClientError && error.status === 409))
        throw error;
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

  const notices = (
    <>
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
    </>
  );
  const policy = (
    <div className={styles.panels} aria-busy={Boolean(busy)}>
      <div className={styles.column}>
        <RoutingFields {...fields} available={available} liveActive={liveActive} />
        {popups && canConfigure && (
          <CampaignSettings
            {...fields}
            limited={limited}
            onLimit={(next) => {
              setLimited(next);
              fields.onChange({
                ...form,
                popupCampaignIds: next ? (form.popupCampaignIds ?? []) : []
              });
            }}
          />
        )}
        {canConfigure && available && (
          <SimulationSettings
            saved={saved}
            testAllowed={testAllowed}
            testing={busy === "test"}
            simulate={simulate}
            receipt={receipt}
          />
        )}
      </div>
      <div className={styles.column}>
        <MappingFields {...fields} />
        <StandardLeadFields />
      </div>
    </div>
  );

  return (
    <div className={styles.page}>
      <PageHeading
        title={title}
        description={t("odoo.settings.description")}
        actions={
          <>
            {dirty && <Badge tone="orange">{t("odoo.settings.dirty")}</Badge>}
            <LinkButton variant="secondary" href="/forms/odoo">
              <Logs size={17} aria-hidden />
              {t("odoo.logs.title")}
            </LinkButton>
            {canConfigure && section !== "connection" && (
              <Button
                type="button"
                disabled={!canSave}
                onClick={() => (live ? setConfirming(true) : void save())}
              >
                {t(busy === "save" ? "common.actions.working" : "common.actions.save")}
              </Button>
            )}
          </>
        }
      />
      <OdooSummary saved={saved} />
      {section !== "connection" && notices}
      <AdminSectionTabs<Section>
        label={title}
        value={section}
        onChange={setSection}
        sections={[
          {
            id: "policy",
            label: t("odoo.settings.policy"),
            icon: <SlidersHorizontal size={17} aria-hidden />,
            content: policy
          },
          {
            id: "connection",
            label: t("odoo.settings.connection"),
            icon: <Plug size={17} aria-hidden />,
            content: (
              <OdooConnectionPanel
                onLiveActiveChange={onLiveActiveChange}
                policyDirty={dirty}
                hasRoutes={saved.routes.length > 0}
              />
            )
          },
          {
            id: "delivery",
            label: t("odoo.delivery.title"),
            icon: <Repeat2 size={17} aria-hidden />,
            content: <DeliverySettings {...fields} />
          }
        ]}
      />
      {confirming && live && (
        <Confirm
          title={t("odoo.settings.verify")}
          description={t("odoo.settings.verifyHint")}
          close={() => setConfirming(false)}
          submit={save}
          resolveError={resolveError}
        />
      )}
      {navigation.dialogProps && <UnsavedChangesDialog {...navigation.dialogProps} />}
    </div>
  );
}
