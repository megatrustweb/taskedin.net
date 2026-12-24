"use client";

import { useState, type ReactNode } from "react";
import { PasswordInput } from "../../../components/auth/password-input";
import { Button, Field, SelectInput, TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { enSmtpMessages } from "../../../i18n/messages/en/smtp";
import { Confirm, Facts, Panel, styles, useAccess, useRead } from "./shared";

type Key = keyof typeof enSmtpMessages extends `system.smtp.${infer K}` ? K : never;
type Tls = "tls" | "starttls" | "capture";
type Connection = { host: string; port: number; tls: Tls; sender: string; username: string };
type Profile = {
  version: number;
  managed: boolean;
  ready: boolean;
  blocked: boolean;
  choices: { host: string; capture: boolean }[];
  settings: (Connection & { hasPassword: boolean }) | null;
};
const path = "/system/email/provider";

function useSmtp() {
  const { t } = useAdminI18n();
  return (key: Key) => t(`system.smtp.${key}`);
}

type Actions = { close: () => void; save: (data: Profile) => void };

export function SmtpPanel({
  editing,
  onEdit,
  refresh
}: {
  editing: boolean;
  onEdit: (editing: boolean) => void;
  refresh: () => void;
}) {
  const smtp = useSmtp();
  const { api, label } = useAccess();
  const { value, state, set } = useRead<Profile>(path);
  const [restore, setRestore] = useState(false);
  const [notice, setNotice] = useState<"changed" | "restored" | null>(null);
  const current = value?.settings;
  const facts: [string, ReactNode][] = [
    [smtp("source"), smtp(value?.managed ? "dashboard" : "server")]
  ];
  if (current) {
    const isolate = (text: string | number) => <bdi dir="ltr">{text}</bdi>;
    facts.push(
      [smtp("host"), isolate(current.host)],
      [smtp("port"), isolate(current.port)],
      [smtp("encryption"), smtp(current.tls)],
      [label("from"), isolate(current.sender)],
      [smtp("username"), current.hasPassword ? isolate(current.username) : smtp("noAuth")]
    );
    if (current.hasPassword) facts.push([smtp("secret"), smtp("saved")]);
  }
  const save = (next: Profile) => {
    set(next);
    onEdit(false);
    setNotice(next.managed ? "changed" : "restored");
    refresh();
  };
  return (
    <Panel title={smtp("provider")}>
      {state ??
        (value && (
          <>
            {!value.ready && <p role="status">{smtp("unavailable")}</p>}
            {value.blocked && <p role="alert">{smtp("blocked")}</p>}
            {!value.choices.length && <p>{smtp("noHosts")}</p>}
            {editing ? (
              <ProviderEditor profile={value} close={() => onEdit(false)} save={save} />
            ) : (
              <>
                <Facts items={facts} />
                <div className={styles.row}>
                  {value.ready && value.choices.length > 0 && (!value.managed || current) && (
                    <Button
                      onClick={() => {
                        setNotice(null);
                        onEdit(true);
                      }}
                    >
                      {smtp(value.managed ? "edit" : "setup")}
                    </Button>
                  )}
                  {value.managed && value.ready && (
                    <Button variant="secondary" onClick={() => setRestore(true)}>
                      {smtp("restore")}
                    </Button>
                  )}
                </div>
                {notice && <span role="status">{smtp(notice)}</span>}
              </>
            )}
            {restore && (
              <Confirm
                title={smtp("restore")}
                description={smtp("restoreConfirm")}
                danger
                close={() => setRestore(false)}
                submit={async (proof) =>
                  save(
                    await api.patch<Profile>(path, {
                      ...proof,
                      version: value.version,
                      settings: null
                    })
                  )
                }
              />
            )}
          </>
        ))}
    </Panel>
  );
}

function ProviderEditor({ profile, close, save }: { profile: Profile } & Actions) {
  const smtp = useSmtp();
  const { api, label } = useAccess();
  const [confirm, setConfirm] = useState(false);
  const original = profile.settings;
  const [host, setHost] = useState(
    original?.host ?? (profile.choices.length === 1 ? profile.choices[0]!.host : "")
  );
  const [tls, setTls] = useState<Tls>(original?.tls === "tls" ? "tls" : "starttls");
  const [port, setPort] = useState(
    String(original && original.tls !== "capture" ? original.port : 587)
  );
  const [sender, setSender] = useState(original?.sender ?? "");
  const [auth, setAuth] = useState(original?.hasPassword ?? true);
  const [username, setUsername] = useState(original?.username ?? "");
  const selected = profile.choices.find((choice) => choice.host === host);
  const capture = selected?.capture;
  const login = auth && !capture;
  const draft: Connection = {
    host,
    port: capture ? 1025 : Number(port),
    tls: capture ? "capture" : tls,
    sender: sender.trim(),
    username: login ? username.trim() : ""
  };
  const reuse =
    original?.hasPassword &&
    draft.host === original.host &&
    draft.tls === original.tls &&
    draft.port === original.port &&
    draft.username === original.username;
  return (
    <>
      <form
        className={styles.group}
        onSubmit={(e) => {
          e.preventDefault();
          setConfirm(true);
        }}
      >
        <div className={styles.row}>
          <Field label={smtp("host")}>
            <SelectInput
              dir="ltr"
              value={selected ? host : ""}
              required
              onChange={(e) => setHost(e.target.value)}
            >
              <option value="">{smtp("choose")}</option>
              {profile.choices.map((item) => (
                <option key={item.host} value={item.host}>
                  {item.host}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={smtp("encryption")}>
            <SelectInput
              disabled={capture}
              value={draft.tls}
              onChange={(e) => {
                const next = e.target.value === "tls" ? "tls" : "starttls";
                setTls(next);
                if (port === "587" || port === "465") setPort(next === "tls" ? "465" : "587");
              }}
            >
              {capture ? (
                <option value="capture">{smtp("capture")}</option>
              ) : (
                <>
                  <option value="starttls">{smtp("starttls")}</option>
                  <option value="tls">{smtp("tls")}</option>
                </>
              )}
            </SelectInput>
          </Field>
          <Field label={smtp("port")}>
            <TextInput
              type="number"
              min={1}
              max={65535}
              required
              dir="ltr"
              disabled={capture}
              value={capture ? 1025 : port}
              onChange={(e) => setPort(e.target.value)}
            />
          </Field>
        </div>
        {capture ? (
          <p>{label("captureNotice")}</p>
        ) : (
          <label className={styles.check}>
            <input type="checkbox" checked={auth} onChange={(e) => setAuth(e.target.checked)} />
            {smtp("auth")}
          </label>
        )}
        <div className={styles.row}>
          <Field label={label("from")}>
            <TextInput
              type="email"
              autoComplete="off"
              dir="ltr"
              maxLength={254}
              required
              value={sender}
              onChange={(e) => setSender(e.target.value)}
            />
          </Field>
          {login && (
            <Field label={smtp("username")}>
              <TextInput
                autoComplete="off"
                dir="ltr"
                maxLength={254}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
          )}
        </div>
        {login && <p>{smtp(reuse ? "keep" : "newSecret")}</p>}
        <div className={styles.row}>
          <Button type="submit" disabled={!selected || !draft.sender || (login && !draft.username)}>
            {smtp("confirm")}
          </Button>
          <Button type="button" variant="secondary" onClick={close}>
            {label("cancel")}
          </Button>
        </div>
      </form>
      {confirm && (
        <Confirm
          title={smtp("confirm")}
          description={smtp("warning")}
          close={() => setConfirm(false)}
          submit={async (proof, form) => {
            const secret = login ? String(form.get("smtpSecret") ?? "") : "";
            save(
              await api.patch<Profile>(path, {
                ...proof,
                version: profile.version,
                settings: { ...draft, secret }
              })
            );
          }}
        >
          {login && (
            <>
              <Field label={smtp("secret")} htmlFor="smtp-password">
                <PasswordInput
                  id="smtp-password"
                  name="smtpSecret"
                  autoComplete="new-password"
                  maxLength={1024}
                  required={!reuse}
                  aria-describedby="smtp-password-help"
                />
              </Field>
              <p className={styles.hint} id="smtp-password-help">
                {smtp(reuse ? "keep" : "newSecret")}
              </p>
            </>
          )}
        </Confirm>
      )}
    </>
  );
}
