"use client";
import { useState } from "react";
import { Mail, Send, NotebookText, ScrollText, Bell, RefreshCw } from "lucide-react";
import {
  Button,
  Field,
  FilterSelectInput,
  LinkButton,
  PageHeading,
  TextInput
} from "../../../components/ui";
import { Confirm, Facts, Flag, List, Panel, useAccess, useRead, styles } from "./shared";
import { useOps } from "../shared";

export const events = [
  "RESET",
  "INVITE",
  "PASSWORD_CHANGED",
  "CONTACT",
  "QUOTE",
  "POPUP",
  "INTEGRATION",
  "SECURITY"
] as const;
export type EventName = (typeof events)[number];
const states = ["ACCEPTED", "CAPTURED", "PENDING", "FAILED"] as const;
type Policy = {
  version: number;
  enabled: boolean;
  senderName: string | null;
  replyTo: string | null;
};
type Overview = { mode: "disabled" | "capture" | "smtp"; from: string | null; policy: Policy };
type Log = {
  reason?: string;
  canRetry: boolean;
  attempt: number;
  id: string;
  status: (typeof states)[number];
  language: "ar" | "en";
  recipient: string;
  event: EventName | "TEST";
  createdAt: string;
};
const pages = { email: Mail, templates: NotebookText, notifications: Bell, logs: ScrollText };
export function MailHeading({ active }: { active: keyof typeof pages }) {
  const { label } = useAccess();
  return (
    <PageHeading
      title={label(active)}
      description={label("mailDesc")}
      actions={
        <div className={styles.row}>
          {(Object.keys(pages) as (keyof typeof pages)[])
            .filter((key) => key !== active)
            .map((key) => {
              const Icon = pages[key];
              return (
                <LinkButton
                  key={key}
                  href={key === "email" ? "/system/email" : "/system/email/" + key}
                  variant="secondary"
                >
                  <Icon size={16} />
                  {label(key)}
                </LinkButton>
              );
            })}
        </div>
      }
    />
  );
}
function MailSettings({ data, refresh }: { data: Overview; refresh: () => void }) {
  const { label, write, allowed, api, locale } = useAccess();
  const [modal, setModal] = useState<"save" | "test" | null>(null);
  const [draft, setDraft] = useState(data.policy);
  const [notice, setNotice] = useState("");
  const changed = JSON.stringify(draft) !== JSON.stringify(data.policy);
  return (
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
              onClick={() => setModal("test")}
            >
              <Send size={15} />
              {label("test")}
            </Button>
          </div>
        ) : null}
        {notice ? <span role="status">{notice}</span> : null}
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
              <Button type="submit" disabled={!changed}>
                {label("save")}
              </Button>
            </div>
          ) : null}
        </form>
      </Panel>
      {modal ? (
        <Confirm
          title={label(modal)}
          close={() => setModal(null)}
          submit={async (proof) => {
            if (modal === "test") {
              const result = await api.post<{ status: "ACCEPTED" | "CAPTURED" }>(
                "/system/email/test",
                { ...proof, language: locale }
              );
              setNotice(label(result.status));
            } else {
              const result = await api.post<{ version: number }>("/system/email/policy", {
                ...proof,
                version: data.policy.version,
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
              setNotice(label("saved"));
              refresh();
            }
          }}
        />
      ) : null}
    </div>
  );
}
export function EmailPage() {
  const { value, state, refresh } = useRead<Overview>("/system/email");
  return (
    <div className="pages-manager">
      <MailHeading active="email" />
      {state ?? (value ? <MailSettings data={value} refresh={refresh} /> : null)}
    </div>
  );
}
export function EmailLogsPage() {
  const { label, locale, api, allowed, write } = useAccess();
  const { label: ops, number } = useOps();
  const [retry, setRetry] = useState<Log>();
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState("");
  const [event, setEvent] = useState("");
  const [page, setPage] = useState(1);
  const path = new URLSearchParams({
    page: String(page),
    ...(status ? { status } : {}),
    ...(event ? { event } : {})
  });
  const { value, state, refresh } = useRead<{ items: Log[]; total: number }>(
    "/system/email/logs?" + path
  );
  return (
    <div className="pages-manager">
      <MailHeading active="logs" />
      {notice && (
        <div role="status" className="notice success">
          {notice}
        </div>
      )}
      {retry && (
        <Confirm
          title={ops("retryConfirm")}
          description={ops("retryMail")}
          close={() => setRetry(undefined)}
          submit={async (proof) => {
            const result = await api.post<{ status: "ACCEPTED" | "CAPTURED" }>(
              "/system/email/logs/" + retry.id + "/retry",
              proof
            );
            setNotice(label(result.status));
            refresh();
          }}
        />
      )}
      <div className={styles.row}>
        <Field label={label("event")}>
          <FilterSelectInput
            value={event}
            onChange={(e) => {
              setEvent(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{label("all")}</option>
            {[...events, "TEST" as const].map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field label={label("status")}>
          <FilterSelectInput
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{label("all")}</option>
            {states.map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Button variant="secondary" onClick={refresh}>
          <RefreshCw size={15} />
          {label("refresh")}
        </Button>
      </div>
      {state ?? (
        <List<Log>
          rows={value?.items ?? []}
          title={label("logs")}
          server={{ total: value?.total ?? 0, page, change: setPage }}
          columns={[
            { id: "event", header: label("event"), cell: ({ row }) => label(row.original.event) },
            {
              id: "attempt",
              header: ops("attempts"),
              cell: ({ row }) => number(row.original.attempt)
            },
            {
              id: "time",
              header: label("date"),
              cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(locale)
            },
            {
              id: "recipient",
              header: label("recipient"),
              cell: ({ row }) => <bdi dir="ltr">{row.original.recipient}</bdi>
            },
            {
              id: "language",
              header: label("language"),
              cell: ({ row }) => label(row.original.language)
            },
            {
              id: "status",
              header: label("status"),
              cell: ({ row }) => (
                <span
                  className={styles.badge}
                  data-state={
                    row.original.status === "FAILED"
                      ? "error"
                      : row.original.status === "PENDING"
                        ? "off"
                        : "on"
                  }
                >
                  {label(row.original.status)}
                </span>
              )
            },
            {
              id: "reason",
              header: ops("details"),
              cell: ({ row }) => (row.original.reason ? ops(row.original.reason) : "—")
            },
            {
              id: "actions",
              cell: ({ row }) =>
                row.original.canRetry && write && allowed("system.jobs.retry") ? (
                  <Button variant="secondary" onClick={() => setRetry(row.original)}>
                    {ops("retry")}
                  </Button>
                ) : null
            }
          ]}
        />
      )}
    </div>
  );
}
