"use client";
import { useState } from "react";
import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import { ConfirmationDialog } from "../../components/confirmation-dialog";
import { Button, ErrorState, FilterSelectInput } from "../../components/ui";
import { LocalTable, Report, ServiceBadge, useOps, styles } from "./shared";
type Task = {
  id: string;
  service: string;
  status: string;
  updatedAt: string;
  attempts: number;
  due: string | null;
  canRetry: boolean;
  version: number;
};
type Result = { worker: string; items: Task[] };

export function JobsPage() {
  const { label, api, failure, number, time } = useOps();
  const [busy, setBusy] = useState(false),
    [selected, select] = useState<Task>(),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const [text, setText] = useState(""),
    [service, setService] = useState(""),
    [status, setStatus] = useState("");
  async function retry(job: Task, reload: () => void) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await api.post<{ queued: boolean }>("/system/jobs/" + job.id + "/retry", {
        version: job.version
      });
      setNotice(result.queued ? "queued" : "pending");
    } catch (e) {
      setError(failure(e));
    } finally {
      select(undefined);
      setBusy(false);
      reload();
    }
  }
  return (
    <Report<Result> title="jobs" description="jobsDesc" endpoint="jobs">
      {({ items, worker }, reload) => {
        const rows = items.filter(
          (row) =>
            (!service || service === row.service) &&
            (!status || status === row.status) &&
            [row.id, label(row.service), label(row.status)]
              .join(" ")
              .toLowerCase()
              .includes(text.trim().toLowerCase())
        );
        return (
          <>
            <div className="row">
              <h2>{label("worker")}</h2>
              <ServiceBadge status={worker} />
            </div>
            {notice && (
              <div role="status" className="notice success">
                {label(notice)}
              </div>
            )}
            {error && <ErrorState message={error} />}
            <AdminFilterBar
              onSubmit={(e) => e.preventDefault()}
              hasActiveFilters={Boolean(text || service || status)}
              onClear={() => {
                setText("");
                setStatus("");
                setService("");
              }}
            >
              <AdminFilterSearch
                placeholder={label("search")}
                value={text}
                onChange={setText}
                onClear={() => setText("")}
              />
              {(["service", "status"] as const).map((key) => (
                <FilterSelectInput
                  key={key}
                  value={key === "service" ? service : status}
                  aria-label={label(key)}
                  onChange={(e) => (key === "service" ? setService : setStatus)(e.target.value)}
                >
                  <option value="">{label(key === "service" ? "allServices" : "allStates")}</option>
                  {Array.from(new Set(items.map((item) => item[key]))).map((option) => (
                    <option key={option} value={option}>
                      {label(option)}
                    </option>
                  ))}
                </FilterSelectInput>
              ))}
            </AdminFilterBar>
            <LocalTable
              key={service + status + text}
              title="jobs"
              rows={rows}
              rowId={(r) => r.id}
              columns={[
                {
                  id: "service",
                  enableSorting: true,
                  header: label("job"),
                  cell: ({ row }) => (
                    <div className={styles.labels}>
                      <strong>{label(row.original.service)}</strong>
                      <small className="muted">
                        <bdi>{row.original.id}</bdi>
                      </small>
                    </div>
                  )
                },
                {
                  id: "status",
                  enableSorting: true,
                  header: label("status"),
                  cell: ({ row }) => <ServiceBadge status={row.original.status} />
                },
                {
                  id: "attempts",
                  enableSorting: true,
                  header: label("attempts"),
                  cell: ({ row }) => number(row.original.attempts)
                },
                {
                  id: "updatedAt",
                  enableSorting: true,
                  header: label("date"),
                  cell: ({ row }) => time(row.original.updatedAt)
                },
                {
                  id: "due",
                  enableSorting: true,
                  header: label("due"),
                  cell: ({ row }) => time(row.original.due)
                },
                {
                  id: "actions",
                  cell: ({ row }) =>
                    row.original.canRetry ? (
                      <Button variant="secondary" onClick={() => select(row.original)}>
                        {label("retry")}
                      </Button>
                    ) : null
                }
              ]}
            />
            {selected && (
              <ConfirmationDialog
                title={label("retryConfirm")}
                description={label("retryDesc")}
                tone="primary"
                confirmLabel={label("retry")}
                onCancel={() => select(undefined)}
                onConfirm={() => void retry(selected, reload)}
                isBusy={busy}
              />
            )}
          </>
        );
      }}
    </Report>
  );
}
