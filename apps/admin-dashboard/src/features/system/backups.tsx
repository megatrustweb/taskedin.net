"use client";
import { Report, Metrics, LocalTable, ServiceBadge, useOps } from "./shared";
type Pair = {
  at: string;
  media: number;
  database: number;
  complete: boolean;
  verified: boolean | null;
};
type Receipt = {
  state: string;
  items?: Pair[];
  checkedAt?: string;
  restoredAt?: string;
  scheduleUtc?: string;
  retention?: number;
};
export function BackupsPage() {
  const { label, time, bytes, number } = useOps();
  return (
    <Report<Receipt>
      title="backups"
      description="backupDesc"
      permission="system.backups.read"
      endpoint="backups"
    >
      {(report) => (
        <>
          <section className="panel stack">
            <div className="row">
              <h2>{label("backup")}</h2>
              <ServiceBadge status={report.state} />
            </div>
            <p className="muted">
              {!report.items
                ? label(report.state === "unconfigured" ? "backupMissing" : "failedCheck")
                : label("now") + " · " + time(report.checkedAt)}
            </p>
          </section>
          {report.items && (
            <>
              <Metrics
                items={[
                  [label("schedule"), report.scheduleUtc ?? "—"],
                  [label("retention"), report.retention ? number(report.retention) : "—"],
                  [label("restore"), time(report.restoredAt)]
                ]}
              />
              <LocalTable
                title="backups"
                rows={report.items}
                rowId={(r) => r.at}
                columns={[
                  {
                    id: "at",
                    header: label("date"),
                    enableSorting: true,
                    cell: ({ row }) => time(row.original.at)
                  },
                  {
                    id: "database",
                    header: label("database"),
                    enableSorting: true,
                    cell: ({ row }) => bytes(row.original.database)
                  },
                  {
                    id: "media",
                    header: label("media"),
                    enableSorting: true,
                    cell: ({ row }) => bytes(row.original.media)
                  },
                  {
                    id: "status",
                    header: label("status"),
                    cell: ({ row: { original: r } }) => (
                      <ServiceBadge
                        status={
                          r.verified
                            ? "verified"
                            : !r.complete
                              ? "incomplete"
                              : r.verified === false
                                ? "corrupt"
                                : "recorded"
                        }
                      />
                    )
                  }
                ]}
              />
            </>
          )}
        </>
      )}
    </Report>
  );
}
