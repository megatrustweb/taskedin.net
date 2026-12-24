"use client";
import { useState } from "react";
import { Mail, NotebookText, ScrollText, Bell, RefreshCw } from "lucide-react";
import { Button, Field, FilterSelectInput, LinkButton, PageHeading } from "../../../components/ui";
import { Confirm, List, useAccess, useRead, styles } from "./shared";
import { MailSettings, type Overview } from "./mail-settings";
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
