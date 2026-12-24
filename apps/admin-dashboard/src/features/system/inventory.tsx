"use client";
import { useState } from "react";
import { Button, ErrorState } from "../../components/ui";
import { LocalTable, ServiceBadge, styles, useOps } from "./shared";
import { storageSize } from "./upload-settings";
import layout from "./upload-sections.module.css";
type Asset = { id: string; fileName: string; fileSize: number; mimeType: string; state: string };
type Result = { items: Asset[]; next: string | null };
const key = (asset: Asset) =>
  JSON.stringify([asset.fileName.toLowerCase(), asset.fileSize, asset.mimeType]);
export function Inventory() {
  const { api, label, number, failure } = useOps();
  const [report, setReport] = useState<Result>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  async function request(asset?: Asset) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (asset) {
        const data = await api.get<{ count: number }>("/system/file-uploads/usage/" + asset.id);
        setCounts((current) => ({ ...current, [asset.id]: data.count }));
      } else {
        const next = report?.next;
        const data = await api.get<Result>(
          "/system/file-uploads/inventory" + (next ? "?after=" + encodeURIComponent(next) : "")
        );
        if (!next) setCounts({});
        setReport({
          ...data,
          items: next && report ? [...report.items, ...data.items] : data.items
        });
      }
    } catch (e) {
      setError(failure(e));
    } finally {
      setBusy(false);
    }
  }
  const groups = new Map<string, number>();
  for (const row of report?.items ?? []) groups.set(key(row), (groups.get(key(row)) ?? 0) + 1);
  return (
    <section className="panel">
      <div className={layout.heading}>
        <h2>{label("inventory")}</h2>
        <Button variant="secondary" disabled={busy} onClick={() => void request()}>
          {label(busy ? "checking" : report?.next ? "next" : "scan")}
        </Button>
      </div>
      <p className="muted">{label("scanDesc")}</p>
      {error && <ErrorState message={error} />}
      {report && (
        <LocalTable
          title="inventory"
          rows={report.items}
          rowId={(row) => row.id}
          columns={[
            {
              id: "fileName",
              header: label("files"),
              enableSorting: true,
              cell: ({ row }) => (
                <div className={styles.labels}>
                  <bdi>{row.original.fileName}</bdi>
                  {(groups.get(key(row.original)) ?? 0) > 1 && <small>{label("possible")}</small>}
                </div>
              )
            },
            {
              id: "fileSize",
              header: label("fileSize"),
              enableSorting: true,
              cell: ({ row }) => <bdi dir="ltr">{storageSize(row.original.fileSize, number)}</bdi>
            },
            {
              id: "state",
              header: label("status"),
              enableSorting: true,
              cell: ({ row }) => <ServiceBadge status={row.original.state} />
            },
            {
              id: "uses",
              header: label("uses"),
              cell: ({ row: { original: r } }) => (
                <>
                  <span className={layout.compactLabel} aria-hidden>
                    {label("uses")}
                  </span>
                  {counts[r.id] === undefined ? (
                    <Button
                      variant="secondary"
                      aria-label={label("usage") + " · " + r.fileName}
                      disabled={busy}
                      onClick={() => void request(r)}
                    >
                      {label("usage")}
                    </Button>
                  ) : counts[r.id] ? (
                    number(counts[r.id]!)
                  ) : (
                    label("unused")
                  )}
                </>
              )
            }
          ]}
        />
      )}
    </section>
  );
}
