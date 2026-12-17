"use client";

import { useState } from "react";
import { Fingerprint, ShieldCheck, Monitor, RefreshCw } from "lucide-react";
import { Button, PageHeading, Field, TextInput } from "../../../components/ui";
import { Confirm, Panel, Flag, Facts, List, useRead, useAccess, styles } from "./shared";
import { MfaPanel } from "./mfa";
import { CaptchaControl } from "./captcha-control";
import { RolePicker, type RoleCoverage } from "./role-picker";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
type Policy = {
  captchaRequired?: boolean;
  requiredMfaRoleIds: string[];
  accountAttempts: number | null;
  sourceAttempts: number | null;
  minimumPasswordLength: number | null;
  sessionMinutes: number | null;
  rememberDays: number | null;
  allowRemember: boolean;
  version: number;
};
type Overview = {
  captchaMandated: boolean;
  captchaConfigured: boolean;
  roles: RoleCoverage[];
  canRequireMfa: boolean;
  policy: Policy;
  defaultExpiry: string;
  defaultRememberDays: number;
  accountAttempts: number;
  sourceAttempts: number;
  accountWindow: number;
  sourceWindow: number;
  captcha: boolean;
  captchaProvider: string;
  secureCookies: boolean;
  protectedStaff: number;
  staff: number;
};
type Session = {
  id: string;
  name: string;
  current: boolean;
  persistent: boolean;
  issuedAt: string;
  expiresAt: string;
};

function Rules({ snapshot, refresh }: { snapshot: Overview; refresh: () => void }) {
  const { label, write, api } = useAccess();
  const [draft, setDraft] = useState(snapshot.policy);
  const [verify, setVerify] = useState(false);
  const [saved, setSaved] = useState(false);
  const changed = (Object.keys(snapshot.policy) as (keyof Policy)[]).some(
    (key) => JSON.stringify(snapshot.policy[key]) !== JSON.stringify(draft[key])
  );
  return (
    <Panel
      title={
        <>
          <Fingerprint size={18} />
          {label("policy")}
        </>
      }
    >
      <p>{label("policyHint")}</p>
      <form
        className={styles.group}
        onSubmit={(e) => {
          e.preventDefault();
          setVerify(true);
        }}
      >
        <div className={styles.row}>
          <Field label={label("minutes")}>
            <TextInput
              disabled={!write}
              type="number"
              min={5}
              max={1440}
              value={draft.sessionMinutes ?? ""}
              placeholder={snapshot.defaultExpiry}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sessionMinutes: e.target.value ? Number(e.target.value) : null
                })
              }
            />
          </Field>
          <Field label={label("days")}>
            <TextInput
              disabled={!write || !draft.allowRemember}
              type="number"
              min={1}
              max={90}
              value={draft.rememberDays ?? ""}
              placeholder={String(snapshot.defaultRememberDays)}
              onChange={(e) =>
                setDraft({ ...draft, rememberDays: e.target.value ? Number(e.target.value) : null })
              }
            />
          </Field>
        </div>
        <div className={styles.row}>
          {(
            [
              ["accountAttempts", 3, 10, snapshot.accountAttempts],
              ["sourceAttempts", 5, 30, snapshot.sourceAttempts],
              ["minimumPasswordLength", 12, 64, 12]
            ] as const
          ).map(([key, min, max, fallback]) => (
            <Field key={key} label={label(key)}>
              <TextInput
                disabled={!write}
                type="number"
                min={min}
                max={max}
                placeholder={String(fallback)}
                value={draft[key] ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, [key]: e.target.value ? Number(e.target.value) : null })
                }
              />
            </Field>
          ))}
        </div>
        <label className={styles.check}>
          <input
            disabled={!write}
            type="checkbox"
            checked={draft.allowRemember}
            onChange={(e) => setDraft({ ...draft, allowRemember: e.target.checked })}
          />
          {label("allow")}
        </label>
        <CaptchaControl
          required={!!draft.captchaRequired}
          mandated={snapshot.captchaMandated}
          configured={snapshot.captchaConfigured}
          disabled={!write}
          onChange={(captchaRequired) => setDraft({ ...draft, captchaRequired })}
        />
        <RolePicker
          roles={snapshot.roles}
          canRequireMfa={snapshot.canRequireMfa}
          value={draft.requiredMfaRoleIds}
          onChange={(requiredMfaRoleIds) => setDraft({ ...draft, requiredMfaRoleIds })}
        />
        {write ? (
          <div className={styles.row}>
            <Button type="submit" disabled={!changed}>
              {label("save")}
            </Button>
            {saved ? <span role="status">{label("saved")}</span> : null}
          </div>
        ) : null}
      </form>
      {verify ? (
        <Confirm
          title={label("policy")}
          close={() => setVerify(false)}
          submit={async (proof) => {
            const next = await api.post<Policy>("/system/security/policy", {
              ...draft,
              ...proof,
              version: snapshot.policy.version
            });
            setDraft(next);
            setSaved(true);
            refresh();
          }}
        />
      ) : null}
    </Panel>
  );
}

function Sessions() {
  const { label, api, allowed, locale } = useAccess();
  const { value, state, refresh } = useRead<Session[]>("/system/security/sessions");
  const [target, setTarget] = useState<Session>();
  const [search, setSearch] = useState("");
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return (
    <section className={styles.group}>
      <div className={styles.tight}>
        <h2>
          <Monitor size={18} /> {label("sessions")}
        </h2>
        <div className={styles.row}>
          <TextInput
            type="search"
            aria-label={label("filter")}
            placeholder={label("filter")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button variant="secondary" type="button" onClick={refresh}>
            <RefreshCw size={16} />
            {label("refresh")}
          </Button>
        </div>
      </div>
      {state ?? (
        <List<Session>
          title={label("sessions")}
          rows={
            value?.filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase())) ??
            []
          }
          columns={[
            { accessorKey: "name", header: label("staff") },
            {
              id: "issuedAt",
              header: label("startTime"),
              cell: ({ row }) => fmt.format(new Date(row.original.issuedAt))
            },
            {
              id: "expiresAt",
              header: label("expires"),
              cell: ({ row }) => fmt.format(new Date(row.original.expiresAt))
            },
            {
              id: "persistent",
              header: label("remember"),
              cell: ({ row }) => <Flag enabled={row.original.persistent} />
            },
            {
              id: "action",
              header: label("action"),
              cell: ({ row }) =>
                row.original.current ? (
                  label("current")
                ) : allowed("system.sessions.revoke") ? (
                  <Button type="button" variant="secondary" onClick={() => setTarget(row.original)}>
                    {label("revoke")}
                  </Button>
                ) : (
                  "—"
                )
            }
          ]}
        />
      )}
      {target ? (
        <Confirm
          title={label("revoke") + " · " + target.name}
          description={label("revokeHint")}
          danger
          close={() => setTarget(undefined)}
          submit={async (proof) => {
            await api.post("/system/security/sessions/" + target.id + "/revoke", proof);
            refresh();
          }}
        />
      ) : null}
    </section>
  );
}
export function SecurityPage() {
  const { t } = useAdminI18n();
  const { label } = useAccess();
  const { value: v, state, refresh } = useRead<Overview>("/system/security");
  return (
    <div className="pages-manager">
      <PageHeading title={t("system.security.title")} description={label("securityDesc")} />
      {state ??
        (v ? (
          <div className={styles.layout}>
            <div className={styles.group}>
              <Rules snapshot={v} refresh={refresh} />
              <MfaPanel key={v.policy.version} onChange={refresh} />
            </div>
            <Panel
              title={
                <>
                  <ShieldCheck size={18} />
                  {label("controls")}
                </>
              }
            >
              <Facts
                items={[
                  [
                    label("staffMfa"),
                    <bdi key="staff">
                      {v.protectedStaff} / {v.staff}
                    </bdi>
                  ],
                  [
                    label("captcha"),
                    <Flag key="captcha" enabled={v.captcha}>
                      {v.captcha ? v.captchaProvider : label("no")}
                    </Flag>
                  ],
                  [label("secureCookies"), <Flag key="cookie" enabled={v.secureCookies} />],
                  [
                    label("limits"),
                    <span key="limits">
                      {v.policy.accountAttempts ?? v.accountAttempts} / {v.accountWindow}{" "}
                      {label("seconds")}
                      <br />
                      {v.policy.sourceAttempts ?? v.sourceAttempts} / {v.sourceWindow}{" "}
                      {label("seconds")}
                    </span>
                  ]
                ]}
              />
            </Panel>
          </div>
        ) : null)}
      <Sessions />
    </div>
  );
}
