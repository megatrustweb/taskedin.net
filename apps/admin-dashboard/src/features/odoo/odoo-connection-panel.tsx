"use client";
import { useEffect, useState } from "react";
import { Cable, ShieldCheck } from "lucide-react";
import { type ConnectionView } from "@taskedin/shared-types-validation";
import { Button } from "../../components/ui";
import { ConnectionInputs, connectionInput } from "./odoo-connection-inputs";
import { CrmTrial } from "./crm-trial";
import { useOdooError } from "./use-odoo-error";
import odoo from "./odoo.module.css";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import {
  Confirm,
  Facts,
  Flag,
  Panel,
  styles,
  useAccess,
  useRead,
  type Proof
} from "../system/access/shared";

const endpoint = "/odoo/connection";
type Action = "edit" | "remove" | "test" | "issue" | "activate" | "pause" | "renew";

function useFreshCheck(checkedAt: string | null | undefined) {
  const [now, setNow] = useState(Date.now);
  const expires = checkedAt ? Date.parse(checkedAt) + 15 * 60_000 : 0;
  useEffect(() => {
    if (!expires || expires <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, expires - Date.now()));
    return () => clearTimeout(timer);
  }, [expires, now]);
  return expires > now;
}

export function OdooConnectionPanel({
  onLiveActiveChange,
  policyDirty,
  hasRoutes
}: {
  onLiveActiveChange?: (active: boolean) => void;
  policyDirty: boolean;
  hasRoutes: boolean;
}) {
  const { api, allowed } = useAccess();
  const { t, date } = useAdminI18n();
  const { state, value, set, refresh } = useRead<ConnectionView>(endpoint);
  const [action, open] = useState<Action>();
  const [feedback, notice] = useState("");
  const resolveError = useOdooError();
  const fresh = useFreshCheck(value?.checkedAt);
  if (state || !value) return state;
  const manage = allowed("odoo.credentials.manage");
  const test = allowed("odoo.connection.test");
  const toggle = allowed("odoo.activate");
  const customOriginAllowed = manage && toggle && value.customOriginAllowed === true;
  const editableView = { ...value, customOriginAllowed };
  const editable =
    manage &&
    value.keyReady &&
    !value.locked &&
    (value.origins.length > 0 || customOriginAllowed) &&
    !value.active;
  const canCheck =
    value.configured && !value.active && value.keyReady && !value.locked && !value.rotating;
  function title(key: Action) {
    return t(key === "edit" && !value?.configured ? "connection.add" : `connection.${key}`);
  }
  const hints = {
    renew: "confirmRenew",
    edit: "hint",
    test: "confirmTest",
    issue: "confirmLogin",
    activate: "confirmActive",
    pause: "confirmPause",
    remove: "confirmRemove"
  } as const;
  async function submit(proof: Proof, data: FormData) {
    if (!action || !value) return;
    const base = { proof, version: value.version };
    const checking = action === "test" || action === "issue";
    const updated =
      action === "edit" || action === "remove"
        ? await api.patch<ConnectionView>(endpoint, {
            ...base,
            ...(action === "remove" ? { connection: null } : connectionInput(data, editableView))
          })
        : action === "renew"
          ? await api.post<ConnectionView>(endpoint + "/refresh", base)
          : checking
            ? await api.post<ConnectionView>(endpoint + "/test", {
                ...base,
                login: action === "issue"
              })
            : await api.post<ConnectionView>(endpoint + "/activation", {
                ...base,
                active: action === "activate"
              });
    set(updated);
    onLiveActiveChange?.(updated.active);
    notice(t(checking || action === "renew" ? "connection.verified" : "connection.saved"));
  }
  function button(key: Action, disabled = false) {
    return (
      <Button
        type="button"
        variant={
          key === "remove" || key === "pause"
            ? "danger"
            : key === "edit" || key === "activate"
              ? "primary"
              : "secondary"
        }
        disabled={disabled}
        onClick={() => {
          notice("");
          open(key);
        }}
      >
        {title(key)}
      </Button>
    );
  }
  const status = value.rotating ? "RENEW" : value.checkCode;
  const ready = status === "READY" && fresh;
  const canDeliver =
    value.liveAllowed && canCheck && ready && !policyDirty && (!manage || value.hasTokens);
  const stored = (ok: boolean) => t(ok ? "connection.present" : "connection.empty");
  return (
    <div className={`${styles.group} ${odoo.connection}`}>
      {feedback && (
        <div className="notice" role="status">
          {feedback}
        </div>
      )}
      {!value.keyReady ? (
        <div className="notice">{t("connection.key")}</div>
      ) : value.locked ? (
        <div className="notice" role="alert">
          {t("connection.lock")}
        </div>
      ) : manage && !value.origins.length && !customOriginAllowed ? (
        <div className="notice">{t("connection.origins")}</div>
      ) : !value.liveAllowed ? (
        <div className="notice">{t("connection.blocked")}</div>
      ) : null}
      <div className={styles.layout}>
        <Panel
          title={
            <>
              <Cable size={18} aria-hidden />
              {t("connection.title")}
            </>
          }
        >
          <p>{t(manage ? "connection.hint" : "connection.restricted")}</p>
          <Facts
            items={[
              [
                t("connection.status"),
                <Flag enabled={value.active && value.liveAllowed}>
                  {t(value.active && value.liveAllowed ? "connection.on" : "connection.off")}
                </Flag>
              ],
              ...(manage
                ? ([
                    [t("connection.server"), <bdi dir="ltr">{value.origin ?? stored(false)}</bdi>],
                    [t("connection.database"), <bdi>{value.database ?? stored(false)}</bdi>],
                    [t("connection.login"), <bdi>{value.login ?? stored(false)}</bdi>],
                    [t("connection.pair"), stored(value.hasTokens)],
                    [t("connection.expiration"), t("connection.unknown")]
                  ] as [string, React.ReactNode][])
                : [])
            ]}
          />
          <div className={styles.row}>
            {manage && button("edit", !editable)}
            {manage && value.configured && button("remove", value.active)}
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                notice("");
                refresh();
              }}
            >
              {t("odoo.refresh")}
            </Button>
          </div>
        </Panel>
        <Panel
          title={
            <>
              <ShieldCheck size={18} aria-hidden />
              {t("connection.check")}
            </>
          }
        >
          <p>{t("connection.testHint")}</p>
          <Flag enabled={ready}>
            {status === "READY" && !fresh
              ? t("connection.expired")
              : status
                ? t(`connection.${status}`)
                : t("connection.never")}
          </Flag>
          <Facts
            items={[
              [
                t("connection.last"),
                value.checkedAt
                  ? date(value.checkedAt, { dateStyle: "medium", timeStyle: "short" })
                  : t("connection.never")
              ],
              [t("connection.fields"), <bdi dir="ltr">{value.fields.join(", ") || "—"}</bdi>]
            ]}
          />
          <div className={styles.row}>
            {test && button("test", !canCheck || policyDirty || (manage && !value.hasTokens))}
            {test && manage && value.hasTokens && button("renew", !canCheck || policyDirty)}
            {test && manage && value.hasLogin && button("issue", !canCheck || policyDirty)}
            {toggle &&
              (value.active ? button("pause") : button("activate", !canDeliver || !hasRoutes))}
          </div>
          {policyDirty && <p className={styles.hint}>{t("connection.pausedHint")}</p>}
          {toggle && !value.active && !hasRoutes && (
            <p className={styles.hint}>{t("connection.routesHint")}</p>
          )}
        </Panel>
      </div>
      {test && toggle && (
        <CrmTrial key={value.version} version={value.version} enabled={canDeliver} />
      )}
      {action && (
        <Confirm
          resolveError={resolveError}
          title={title(action)}
          description={t(`connection.${hints[action]}`)}
          close={() => open(undefined)}
          danger={action === "remove" || action === "pause"}
          submit={submit}
          validate={(data) =>
            action === "edit" && !connectionInput(data, editableView)
              ? t("connection.bad")
              : undefined
          }
        >
          {action === "edit" ? <ConnectionInputs value={editableView} /> : null}
        </Confirm>
      )}
    </div>
  );
}
