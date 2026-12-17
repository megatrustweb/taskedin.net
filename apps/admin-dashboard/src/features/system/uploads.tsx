"use client";
import { useState } from "react";
import { AdminDialog } from "../../components/admin-dialog";
import { Button, ErrorState, Field, TextInput, SelectInput } from "../../components/ui";
import { Pencil } from "lucide-react";
import { TableIconButton } from "../../components/data-table/admin-data-table";
import { ApiClientError } from "../../lib/api-client";
import { Inventory } from "./inventory";
import { Report, Metrics, LocalTable, ServiceBadge, styles, useOps } from "./shared";

const types = ["images", "svg", "documents", "videos"] as const;
type Kind = (typeof types)[number];
type Limit = { enabled: boolean; mb: number; blocked?: string[] };
type Rules = Record<Kind, Limit> & {
  optimization: { format: string; quality: number; maxSide: number };
};
type UploadData = {
  rules: Rules;
  version: number;
  ceilings: Record<Kind, number>;
  formats: Record<Kind, string[]>;
  scanner: boolean;
  provider: string;
  state: string;
  available: number | null;
  groups: { mime: string; files: number; bytes: number; provider: string }[];
};

function Editor({ initial, reload }: { initial: UploadData; reload: () => void }) {
  const { api, label, bytes, number, can, failure } = useOps();
  const { rules, ceilings, groups } = initial;
  const [edit, setEdit] = useState<Kind | "optimization">(),
    [draft, setDraft] = useState(rules),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const write = can("system.uploads.write");
  const config = draft.optimization;
  function open(key: Kind | "optimization") {
    setDraft(rules);
    setError("");
    setEdit(key);
  }
  async function save() {
    if (busy) return;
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
      <Metrics
        items={[
          [
            label("provider"),
            <span key="provider">
              {initial.provider.toUpperCase()} · <ServiceBadge status={initial.state} />
            </span>
          ],
          [label("files"), number(groups.reduce((n, g) => n + g.files, 0))],
          [label("bytes"), bytes(groups.reduce((n, g) => n + g.bytes, 0))],
          [label("available"), bytes(initial.available)]
        ]}
      />
      <section className="panel stack">
        <h2>{label("rules")}</h2>
        <LocalTable
          title="rules"
          rowId={(row) => row.kind}
          rows={types.map((kind) => ({ kind, ...rules[kind] }))}
          columns={[
            {
              id: "kind",
              header: label("type"),
              cell: ({ row }) => <strong>{label(row.original.kind)}</strong>
            },
            {
              id: "enabled",
              header: label("status"),
              cell: ({ row }) => (
                <ServiceBadge status={row.original.enabled ? "enabled" : "disabled"} />
              )
            },
            { id: "mb", header: label("limit"), cell: ({ row }) => number(row.original.mb) },
            {
              id: "max",
              header: label("max"),
              cell: ({ row }) => number(ceilings[row.original.kind])
            },
            {
              id: "actions",
              cell: ({ row }) =>
                write ? (
                  <TableIconButton
                    icon={<Pencil size={16} />}
                    label={label("edit") + " " + label(row.original.kind)}
                    onClick={() => open(row.original.kind)}
                  />
                ) : null
            }
          ]}
        />
        <p className="muted">{label(initial.scanner ? "scanner" : "checkTypeDesc")}</p>
      </section>
      <section className="panel stack">
        <div className="row">
          <h2>
            {label("optimization")} · {label(rules.optimization.format)}
          </h2>
          {write && (
            <Button variant="secondary" onClick={() => open("optimization")}>
              {label("edit")}
            </Button>
          )}
        </div>
        <p className="muted">{label("optimizationDesc")}</p>
        {rules.optimization.format !== "original" && (
          <p>
            {label("quality")} {number(rules.optimization.quality)} · {label("maxSide")}{" "}
            {number(rules.optimization.maxSide)}
          </p>
        )}
      </section>
      <section className="panel stack">
        <h2>{label("distribution")}</h2>
        <LocalTable
          title="distribution"
          rows={groups}
          rowId={(r) => r.provider + r.mime}
          columns={[
            {
              id: "provider",
              header: label("provider"),
              enableSorting: true,
              cell: ({ row }) => (row.original.provider === "S3" ? "S3" : label("development"))
            },
            {
              id: "mime",
              header: label("type"),
              enableSorting: true,
              cell: ({ row }) => <bdi dir="ltr">{row.original.mime}</bdi>
            },
            {
              id: "files",
              header: label("files"),
              enableSorting: true,
              cell: ({ row }) => number(row.original.files)
            },
            {
              id: "bytes",
              header: label("bytes"),
              enableSorting: true,
              cell: ({ row }) => bytes(row.original.bytes)
            }
          ]}
        />
      </section>
      {can("media.read") && <Inventory />}
      {write && edit && (
        <AdminDialog
          open
          title={label(edit)}
          description={label(edit === "optimization" ? "optimizationDesc" : "uploadsDesc")}
          isBusy={busy}
          onClose={() => setEdit(undefined)}
          footer={
            <Button
              type="submit"
              form="upload-rules"
              disabled={
                busy ||
                JSON.stringify(draft) === JSON.stringify(rules) ||
                (edit !== "optimization" &&
                  draft[edit].enabled &&
                  draft[edit].blocked?.length === initial.formats[edit].length) ||
                (draft.images.enabled &&
                  draft.images.blocked?.includes("." + draft.optimization.format))
              }
            >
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
                    onChange={(e) =>
                      setDraft({ ...draft, optimization: { ...config, format: e.target.value } })
                    }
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
                                !draft[edit].enabled || ext === "." + draft.optimization.format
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
                <Field label={label("limit")} hint={label("max") + " · " + number(ceilings[edit])}>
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
