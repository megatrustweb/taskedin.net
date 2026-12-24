"use client";
import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { Button, Field, TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { Confirm, Facts, Flag, Panel, useAccess, styles } from "./shared";
import { SmtpPanel } from "./smtp-provider";

type Policy = {
  version: number;
  enabled: boolean;
  senderName: string | null;
  replyTo: string | null;
};
export type Overview = {
  providerVersion: number;
  mode: "disabled" | "capture" | "smtp";
  from: string | null;
  policy: Policy;
};
export function MailSettings({ data, refresh }: { data: Overview; refresh: () => void }) {
  const { label, write, allowed, api, locale } = useAccess();
  const { t } = useAdminI18n();
  const [editing, setEditing] = useState(false);
  const [modal, setModal] = useState<"save" | "test" | null>(null);
  const [draft, setDraft] = useState(data.policy);
  const [notice, setNotice] = useState<
    "system.access.saved" | "system.smtp.accepted" | "system.smtp.captured" | null
  >(null);
  const changed = editing || JSON.stringify(draft) !== JSON.stringify(data.policy);
  return (
    <div className={styles.group}>
      <div className={styles.layout}>
        <Panel
          title={
            <>
              <Mail size={18} />
              {label("transport")}
            </>
          }
        >
          <Facts
            items={[
              [
                label("transport"),
                <Flag key="transport" enabled={data.mode !== "disabled"}>
                  {label(data.mode)}
                </Flag>
              ],
              [
                label("from"),
                <bdi key="from" dir="ltr">
                  {data.from ?? "—"}
                </bdi>
              ],
              [
                label("enabled"),
                <Flag key="status" enabled={data.mode !== "disabled" && data.policy.enabled} />
              ]
            ]}
          />
          <p>
            {label(
              data.mode === "disabled"
                ? "disabledNotice"
                : data.mode === "capture"
                  ? "captureNotice"
                  : "smtpNotice"
            )}
          </p>
          {allowed("system.email.test") ? (
            <div>
              <Button
                variant="secondary"
                disabled={data.mode === "disabled" || !data.policy.enabled || changed}
                onClick={() => {
                  setNotice(null);
                  setModal("test");
                }}
              >
                <Send size={15} />
                {label("test")}
              </Button>
            </div>
          ) : null}
          {changed && allowed("system.email.test") && <p>{t("system.smtp.locked")}</p>}
          {notice && !changed ? <span role="status">{t(notice)}</span> : null}
        </Panel>
        <Panel title={label("sender")}>
          <form
            className={styles.group}
            onSubmit={(e) => {
              e.preventDefault();
              setModal("save");
            }}
          >
            <Field label={label("name")}>
              <TextInput
                maxLength={80}
                dir="auto"
                disabled={!write}
                value={draft.senderName ?? ""}
                onChange={(e) => setDraft({ ...draft, senderName: e.target.value })}
              />
            </Field>
            <Field label={label("reply")}>
              <TextInput
                maxLength={254}
                type="email"
                dir="ltr"
                disabled={!write}
                value={draft.replyTo ?? ""}
                onChange={(e) => setDraft({ ...draft, replyTo: e.target.value })}
              />
            </Field>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={draft.enabled}
                disabled={!write}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              {label("enabled")}
            </label>
            <p>{label("disabledWarning")}</p>
            {write ? (
              <div>
                <Button type="submit" disabled={!changed || editing}>
                  {label("save")}
                </Button>
              </div>
            ) : null}
          </form>
        </Panel>
      </div>
      {write && allowed("system.read") && allowed("system.email.configure") && (
        <SmtpPanel
          editing={editing}
          onEdit={(value) => {
            setNotice(null);
            setEditing(value);
          }}
          refresh={refresh}
        />
      )}
      {modal ? (
        <Confirm
          title={label(modal)}
          close={() => setModal(null)}
          submit={async (proof) => {
            if (modal === "test") {
              const result = await api.post<{ status: "ACCEPTED" | "CAPTURED" }>(
                "/system/email/test",
                {
                  ...proof,
                  language: locale,
                  providerVersion: data.providerVersion,
                  policyVersion: data.policy.version
                }
              );
              setNotice(
                result.status === "CAPTURED" ? "system.smtp.captured" : "system.smtp.accepted"
              );
            } else {
              const result = await api.post<{ version: number }>("/system/email/policy", {
                ...proof,
                version: draft.version,
                enabled: draft.enabled,
                replyTo: draft.replyTo ?? "",
                senderName: draft.senderName ?? ""
              });
              setDraft({
                ...draft,
                version: result.version,
                senderName: draft.senderName?.trim() || null,
                replyTo: draft.replyTo || null
              });
              setNotice("system.access.saved");
              refresh();
            }
          }}
        />
      ) : null}
    </div>
  );
}
