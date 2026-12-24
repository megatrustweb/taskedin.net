"use client";
import { useCallback, useState } from "react";
import { AdminDialog } from "../../components/admin-dialog";
import { Button, ErrorState, Field, TextInput, SelectInput } from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { Report, styles, useOps } from "./shared";
import { UploadSections } from "./upload-sections";
import type { Kind, UploadData, UploadTab } from "./upload-settings";

function Editor({
  initial,
  reload,
  tab,
  onTab
}: {
  initial: UploadData;
  reload: () => void;
  tab: UploadTab;
  onTab: (tab: UploadTab) => void;
}) {
  const { api, label, number, can, failure } = useOps();
  const { rules, ceilings } = initial;
  const [edit, setEdit] = useState<Kind | "optimization">(),
    [draft, setDraft] = useState(rules),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const write = can("system.uploads.write");
  const config = draft.optimization;
  const noFormats =
    edit &&
    edit !== "optimization" &&
    draft[edit].enabled &&
    draft[edit].blocked?.length === initial.formats[edit].length;
  const blockedOutput = draft.images.enabled && draft.images.blocked?.includes("." + config.format);
  const cannotSave =
    busy || !write || JSON.stringify(draft) === JSON.stringify(rules) || noFormats || blockedOutput;
  const open = useCallback(
    (key: Kind | "optimization") => {
      setDraft(rules);
      setError("");
      setEdit(key);
    },
    [rules]
  );
  async function save() {
    if (cannotSave) return;
    setBusy(true);
    setError("");
    try {
      await api.patch("/system/file-uploads", { version: initial.version, rules: draft });
      setEdit(undefined);
      reload();
    } catch (error) {
      setError(
        error instanceof ApiClientError && error.status === 409 ? label("conflict") : failure(error)
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <UploadSections data={initial} tab={tab} onTab={onTab} onEdit={write ? open : undefined} />
      {write && edit && (
        <AdminDialog
          open
          title={label(edit)}
          description={label(edit === "optimization" ? "optimizationDesc" : "uploadsDesc")}
          isBusy={busy}
          onClose={() => setEdit(undefined)}
          footer={
            <Button type="submit" form="upload-rules" disabled={cannotSave}>
              {label("save")}
            </Button>
          }
        >
          <form
            className="stack"
            id="upload-rules"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            {edit === "optimization" ? (
              <>
                <Field label={label("format")}>
                  <SelectInput
                    value={config.format}
                    onChange={(e) => {
                      const format = e.target.value;
                      const values = format === "original" ? rules.optimization : config;
                      setDraft({ ...draft, optimization: { ...values, format } });
                    }}
                  >
                    <option value="original">{label("original")}</option>
                    <option value="webp" disabled={draft.images.blocked?.includes(".webp")}>
                      WebP
                    </option>
                    <option value="avif" disabled={draft.images.blocked?.includes(".avif")}>
                      AVIF
                    </option>
                  </SelectInput>
                </Field>
                {config.format !== "original" &&
                  (["quality", "maxSide"] as const).map((key) => (
                    <Field key={key} label={label(key)}>
                      <TextInput
                        type="number"
                        min={key === "quality" ? 35 : 320}
                        max={key === "quality" ? 100 : 8192}
                        required
                        value={config[key] || ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            optimization: { ...config, [key]: Number(e.target.value) }
                          })
                        }
                      />
                    </Field>
                  ))}
              </>
            ) : (
              <>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={draft[edit].enabled}
                    onChange={(e) =>
                      setDraft({ ...draft, [edit]: { ...draft[edit], enabled: e.target.checked } })
                    }
                  />
                  {label("enabled")}
                </label>
                {initial.formats[edit].length > 1 && (
                  <div role="group" aria-label={label("formats")}>
                    <strong>{label("formats")}</strong>
                    <div className={styles.formats}>
                      {initial.formats[edit].map((ext) => {
                        const blocked = draft[edit].blocked ?? [];
                        return (
                          <label key={ext} className={styles.check}>
                            <input
                              type="checkbox"
                              checked={!blocked.includes(ext)}
                              disabled={
                                !draft[edit].enabled ||
                                (ext === "." + config.format && !blocked.includes(ext))
                              }
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  [edit]: {
                                    ...draft[edit],
                                    blocked: e.target.checked
                                      ? blocked.filter((x) => x !== ext)
                                      : [...blocked, ext]
                                  }
                                })
                              }
                            />
                            <bdi dir="ltr">{ext.toUpperCase()}</bdi>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <Field
                  label={label("limitField")}
                  hint={label("max") + " · " + number(ceilings[edit]) + " MiB"}
                >
                  <TextInput
                    required
                    type="number"
                    min={1}
                    max={ceilings[edit]}
                    value={draft[edit].mb || ""}
                    onChange={(e) =>
                      setDraft({ ...draft, [edit]: { ...draft[edit], mb: Number(e.target.value) } })
                    }
                  />
                </Field>
              </>
            )}
            {noFormats && (
              <p role="alert" className="notice">
                {label("chooseFormat")}
              </p>
            )}
            {blockedOutput && (
              <p role="alert" className="notice">
                {label("allowOutput")}
              </p>
            )}
            {error && <ErrorState message={error} />}
          </form>
        </AdminDialog>
      )}
    </>
  );
}

export function UploadPage() {
  const { label } = useOps();
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<UploadTab>("rules");
  return (
    <Report<UploadData> title="uploads" description="uploadsDesc" endpoint="file-uploads">
      {(data, reload) => (
        <>
          {saved && (
            <div role="status" className="notice success">
              {label("saved")}
            </div>
          )}
          <Editor
            initial={data}
            tab={tab}
            onTab={(next) => {
              setSaved(false);
              setTab(next);
            }}
            reload={() => {
              setSaved(true);
              reload();
            }}
          />
        </>
      )}
    </Report>
  );
}
