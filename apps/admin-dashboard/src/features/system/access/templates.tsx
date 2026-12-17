"use client";

import { useState } from "react";
import { Pencil, Eye } from "lucide-react";
import { AdminDialog } from "../../../components/admin-dialog";
import { LocalizedField } from "../../../components/localized-field";
import { Button, Field, SelectInput } from "../../../components/ui";
import { Confirm, Flag, List, useRead, useAccess, styles } from "./shared";
import { MailHeading, type EventName } from "./mail";

type Template = {
  event: EventName;
  version: number;
  language: "ar" | "en";
  enabled: boolean;
  subjectEn: string;
  subjectAr: string;
  bodyAr: string;
  bodyEn: string;
  recipients: string[];
};
type Person = { id: string; name: string; events: EventName[] };
const account = (t: Template) =>
  t.event === "INVITE" || t.event === "RESET" || t.event === "PASSWORD_CHANGED";

function People({ draft, set }: { draft: Template; set: (t: Template) => void }) {
  const { label } = useAccess();
  const { value, state } = useRead<Person[]>("/system/email/recipients");
  const list = value?.filter((p) => p.events.includes(draft.event)) ?? [];
  const stale = draft.recipients.filter((id) => !list.some((p) => p.id === id));
  return (
    <>
      <p className={styles.hint}>{label("recipientsHint")}</p>
      {state ?? (
        <div className={styles.people}>
          {!list.length ? <span>{label("empty")}</span> : null}
          {list.map((p) => {
            const selected = draft.recipients.includes(p.id);
            return (
              <label className={styles.check} key={p.id}>
                <input
                  type="checkbox"
                  checked={selected}
                  disabled={!selected && draft.recipients.length >= 10}
                  onChange={(e) =>
                    set({
                      ...draft,
                      recipients: e.target.checked
                        ? [...draft.recipients, p.id]
                        : draft.recipients.filter((id) => id !== p.id)
                    })
                  }
                />
                {p.name}
              </label>
            );
          })}
          {stale.length ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                set({ ...draft, recipients: draft.recipients.filter((id) => !stale.includes(id)) })
              }
            >
              {label("refresh")}
            </Button>
          ) : null}
        </div>
      )}
    </>
  );
}
function Edit({
  record,
  notifications,
  close,
  saved
}: {
  record: Template;
  notifications: boolean;
  close: () => void;
  saved: () => void;
}) {
  const { api, label, locale, write } = useAccess();
  const [draft, set] = useState(record);
  const [language, switchLanguage] = useState<"ar" | "en">(locale);
  const [verify, confirm] = useState(false);
  const subject = language === "ar" ? "subjectAr" : "subjectEn",
    body = language === "ar" ? "bodyAr" : "bodyEn";
  const changed = JSON.stringify(record) !== JSON.stringify(draft);
  const ready =
    !!(
      draft.bodyAr.trim() &&
      draft.bodyEn.trim() &&
      draft.subjectAr.trim() &&
      draft.subjectEn.trim()
    ) &&
    (!notifications || !draft.enabled || draft.recipients.length > 0);
  const fixed = draft.event === "RESET" || draft.event === "INVITE";
  return (
    <>
      <AdminDialog
        open={!verify}
        title={label(draft.event)}
        isDirty={changed}
        description={notifications ? label("notifications") : label("templateHint")}
        onClose={close}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={close}>
              {label("close")}
            </Button>
            {write ? (
              <Button type="button" onClick={() => confirm(true)} disabled={!changed || !ready}>
                {label("save")}
              </Button>
            ) : null}
          </>
        }
      >
        <div className={styles.group}>
          {notifications ? (
            <>
              <label className={styles.check}>
                <input
                  disabled={!write}
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => set({ ...draft, enabled: e.target.checked })}
                />
                {label("enabled")}
              </label>
              {write ? (
                <People draft={draft} set={set} />
              ) : (
                <span>
                  {label("recipients")} · {draft.recipients.length}
                </span>
              )}
            </>
          ) : (
            <>
              {write ? (
                <>
                  <LocalizedField
                    label={label("subject")}
                    maxLength={160}
                    language={language}
                    onLanguageChange={switchLanguage}
                    value={{ ar: draft.subjectAr, en: draft.subjectEn }}
                    onChange={(lang, text) =>
                      set({ ...draft, [lang === "ar" ? "subjectAr" : "subjectEn"]: text })
                    }
                  />
                  <LocalizedField
                    label={label("body")}
                    maxLength={3000}
                    kind="textarea"
                    rows={6}
                    language={language}
                    onLanguageChange={switchLanguage}
                    value={{ ar: draft.bodyAr, en: draft.bodyEn }}
                    onChange={(lang, text) =>
                      set({ ...draft, [lang === "ar" ? "bodyAr" : "bodyEn"]: text })
                    }
                  />
                  <code dir="ltr">
                    {"{{link}}"} {fixed ? "{{minutes}}" : ""}
                  </code>
                </>
              ) : (
                <Field label={label("preview")}>
                  <SelectInput
                    value={language}
                    onChange={(e) => switchLanguage(e.target.value as "ar" | "en")}
                  >
                    <option value="ar">{label("ar")}</option>
                    <option value="en">{label("en")}</option>
                  </SelectInput>
                </Field>
              )}
              <div className={styles.preview} dir={language === "ar" ? "rtl" : "ltr"}>
                <strong>{draft[subject]}</strong>
                <p>{draft[body]}</p>
              </div>
            </>
          )}
          <Field label={label("language")}>
            <SelectInput
              disabled={!write}
              value={draft.language}
              onChange={(e) => set({ ...draft, language: e.target.value as "en" | "ar" })}
            >
              <option value="ar">{label("ar")}</option>
              <option value="en">{label("en")}</option>
            </SelectInput>
          </Field>
        </div>
      </AdminDialog>
      {verify ? (
        <Confirm
          title={label(draft.event)}
          close={() => confirm(false)}
          submit={async (proof) => {
            const {
              event,
              version,
              enabled,
              subjectAr,
              subjectEn,
              bodyAr,
              bodyEn,
              recipients,
              language
            } = draft;
            await api.post("/system/email/templates", {
              event,
              version,
              enabled,
              subjectAr,
              subjectEn,
              bodyAr,
              bodyEn,
              recipients,
              language,
              ...proof
            });
            saved();
          }}
        />
      ) : null}
    </>
  );
}

function Templates({ notifications = false }: { notifications?: boolean }) {
  const { label, locale, write } = useAccess();
  const { value, state, refresh } = useRead<Template[]>("/system/email/templates");
  const [edit, set] = useState<Template>();
  const [saved, setSaved] = useState(false);
  const section = notifications ? "notifications" : "templates";
  const data = (value ?? [])
    .filter((t) => !notifications || !account(t))
    .map((t) => ({ ...t, id: t.event }));
  return (
    <div className="pages-manager">
      <MailHeading active={section} />
      {saved ? (
        <div className="success" role="status">
          {label("saved")}
        </div>
      ) : null}
      {state ?? (
        <List
          rows={data}
          title={label(section)}
          columns={[
            { id: "event", header: label("event"), cell: ({ row }) => label(row.original.event) },
            {
              id: "detail",
              header: label(notifications ? "recipients" : "subject"),
              cell: ({ row }) =>
                notifications
                  ? row.original.recipients.length
                  : locale === "ar"
                    ? row.original.subjectAr
                    : row.original.subjectEn
            },
            {
              id: "language",
              header: label("language"),
              cell: ({ row }) => label(row.original.language)
            },
            {
              id: "status",
              header: label("status"),
              cell: ({ row }) => <Flag enabled={row.original.enabled} />
            },
            {
              id: "action",
              header: label("action"),
              cell: ({ row }) => (
                <Button
                  variant="secondary"
                  onClick={() => {
                    set(row.original);
                    setSaved(false);
                  }}
                >
                  {write ? <Pencil size={15} /> : <Eye size={15} />}
                  {label(write ? "edit" : "preview")}
                </Button>
              )
            }
          ]}
        />
      )}
      {edit ? (
        <Edit
          record={edit}
          notifications={notifications}
          close={() => set(undefined)}
          saved={() => {
            set(undefined);
            setSaved(true);
            refresh();
          }}
        />
      ) : null}
    </div>
  );
}
export function EmailTemplatesPage() {
  return <Templates />;
}
export function EmailNotificationsPage() {
  return <Templates notifications />;
}
