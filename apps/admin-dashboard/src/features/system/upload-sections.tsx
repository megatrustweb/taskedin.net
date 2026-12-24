import type { ColumnDef } from "@tanstack/react-table";
import { memo } from "react";
import {
  Files,
  HardDrive,
  Image as ImageIcon,
  Pencil,
  ScanSearch,
  ShieldCheck
} from "lucide-react";
import { AdminSectionTabs } from "../../components/admin-section-tabs";
import { TableIconButton } from "../../components/data-table/admin-data-table";
import { Button } from "../../components/ui";
import { Inventory } from "./inventory";
import { LocalTable, Metrics, ServiceBadge, useOps } from "./shared";
import {
  storageSize,
  uploadTypes,
  type Kind,
  type UploadData,
  type UploadTab
} from "./upload-settings";
import styles from "./upload-sections.module.css";

type SectionProps = {
  data: UploadData;
  onEdit?: (kind: Kind | "optimization") => void;
};

// Keep the triggering table button mounted while the dialog changes its draft.
const Rules = memo(function Rules({ data, onEdit }: SectionProps) {
  const { label, number } = useOps();
  const columns: ColumnDef<Kind>[] = [
    {
      id: "kind",
      header: label("type"),
      cell: ({ row: { original: kind } }) => (
        <div className={styles.kind}>
          <strong>{label(kind)}</strong>
          <ServiceBadge status={data.rules[kind].enabled ? "enabled" : "disabled"} />
        </div>
      )
    },
    {
      id: "formats",
      header: label("formats"),
      cell: ({ row: { original: kind } }) => {
        const rule = data.rules[kind];
        const formats = data.formats[kind].filter((ext) => !rule.blocked?.includes(ext));
        return (
          <>
            <span className={styles.compactLabel} aria-hidden>
              {label("formats")}
            </span>
            {rule.enabled ? (
              <bdi dir="ltr" className={styles.formats}>
                {formats.map((ext) => ext.slice(1).toUpperCase()).join(", ")}
              </bdi>
            ) : (
              <span className="muted">{label("noFormats")}</span>
            )}
          </>
        );
      }
    },
    {
      id: "limit",
      header: label("limit"),
      cell: ({ row: { original: kind } }) => (
        <div className={styles.limit}>
          <strong>
            <bdi dir="ltr">{number(data.rules[kind].mb)} MiB</bdi>
          </strong>
          <small>
            {label("max")} · <bdi dir="ltr">{number(data.ceilings[kind])} MiB</bdi>
          </small>
        </div>
      )
    }
  ];
  if (onEdit) {
    columns.push({
      id: "actions",
      cell: ({ row }) => (
        <TableIconButton
          icon={<Pencil size={16} aria-hidden />}
          label={label("edit") + " " + label(row.original)}
          onClick={() => onEdit(row.original)}
        />
      )
    });
  }
  return (
    <section className="panel">
      <h2>{label("rules")}</h2>
      <LocalTable title="rules" rowId={(kind) => kind} rows={[...uploadTypes]} columns={columns} />
      <div className={styles.checks}>
        <ShieldCheck aria-hidden size={18} />
        <div>
          <strong>{label("checkType")}</strong>
          <p className="muted">{label(data.scanner ? "scanner" : "checkTypeDesc")}</p>
        </div>
      </div>
    </section>
  );
});

function Optimization({ data, onEdit }: SectionProps) {
  const { label, number } = useOps();
  const { format, quality, maxSide } = data.rules.optimization;
  const converted = format !== "original";
  return (
    <section className="panel">
      <div className={styles.heading}>
        <h2>{label("optimization")}</h2>
        {onEdit && (
          <Button type="button" variant="secondary" onClick={() => onEdit("optimization")}>
            <Pencil size={16} aria-hidden />
            {label("edit")}
          </Button>
        )}
      </div>
      <p className="muted">{label(converted ? "optimizationDesc" : "originalDesc")}</p>
      <dl className={styles.values}>
        <div>
          <dt>{label("format")}</dt>
          <dd>
            {converted ? <bdi>{format === "webp" ? "WebP" : "AVIF"}</bdi> : label("original")}
          </dd>
        </div>
        {converted && (
          <>
            <div>
              <dt>{label("quality")}</dt>
              <dd>{number(quality)}</dd>
            </div>
            <div>
              <dt>{label("maxSide")}</dt>
              <dd>{number(maxSide)}</dd>
            </div>
          </>
        )}
      </dl>
    </section>
  );
}

function Storage({ data }: Pick<SectionProps, "data">) {
  const { label, number } = useOps();
  const provider = (key: string) => (key.toLowerCase() === "s3" ? "S3" : label("localStorage"));
  const { groups } = data;
  return (
    <>
      <Metrics
        items={[
          [
            label("provider"),
            <span className={styles.kind} key="provider">
              {provider(data.provider)} <ServiceBadge status={data.state} />
            </span>
          ],
          [label("files"), number(groups.reduce((n, g) => n + g.files, 0))],
          [
            label("bytes"),
            <bdi key="size" dir="ltr">
              {storageSize(
                groups.reduce((n, g) => n + g.bytes, 0),
                number
              )}
            </bdi>
          ],
          [
            label("available"),
            data.available === null ? (
              label("notReported")
            ) : (
              <bdi key="free" dir="ltr">
                {storageSize(data.available, number)}
              </bdi>
            )
          ]
        ]}
      />
      <section className="panel">
        <h2>{label("distribution")}</h2>
        <LocalTable
          title="distribution"
          rows={groups}
          rowId={(row) => row.provider + row.mime}
          columns={[
            {
              id: "provider",
              header: label("provider"),
              enableSorting: true,
              cell: ({ row }) => (
                <>
                  <span className={styles.compactLabel} aria-hidden>
                    {label("provider")}
                  </span>
                  {provider(row.original.provider)}
                </>
              )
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
              cell: ({ row }) => (
                <>
                  <span className={styles.compactLabel} aria-hidden>
                    {label("files")}
                  </span>
                  {number(row.original.files)}
                </>
              )
            },
            {
              id: "bytes",
              header: label("bytes"),
              enableSorting: true,
              cell: ({ row }) => (
                <>
                  <span className={styles.compactLabel} aria-hidden>
                    {label("bytes")}
                  </span>
                  <bdi dir="ltr">{storageSize(row.original.bytes, number)}</bdi>
                </>
              )
            }
          ]}
        />
      </section>
    </>
  );
}

export function UploadSections({
  data,
  tab,
  onTab,
  onEdit
}: SectionProps & {
  tab: UploadTab;
  onTab: (tab: UploadTab) => void;
}) {
  const { label, can } = useOps();
  return (
    <div className={styles.uploads}>
      <AdminSectionTabs<UploadTab>
        value={tab}
        onChange={onTab}
        label={label("uploads")}
        sections={[
          {
            id: "rules",
            label: label("rules"),
            icon: <Files size={16} aria-hidden />,
            content: <Rules data={data} onEdit={onEdit} />
          },
          {
            id: "optimization",
            label: label("optimization"),
            icon: <ImageIcon size={16} aria-hidden />,
            content: <Optimization data={data} onEdit={onEdit} />
          },
          {
            id: "distribution",
            label: label("distribution"),
            icon: <HardDrive size={16} aria-hidden />,
            content: <Storage data={data} />
          },
          ...(can("media.read")
            ? [
                {
                  id: "inventory" as const,
                  label: label("inventory"),
                  icon: <ScanSearch size={16} aria-hidden />,
                  content: <Inventory />
                }
              ]
            : [])
        ]}
      />
    </div>
  );
}
