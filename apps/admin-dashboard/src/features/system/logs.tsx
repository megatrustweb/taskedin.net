"use client";
import { useState } from "react";
import { AdminDataTable, type AdminTableSort } from "../../components/data-table/admin-data-table";
import { AdminDialog } from "../../components/admin-dialog";
import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import { Button, Field, FilterSelectInput, LinkButton, TextInput } from "../../components/ui";
import { Metrics, Report, ServiceBadge, styles, useOps } from "./shared";

type Event = {
  id: string;
  service: string;
  severity: string;
  status: number;
  operation: string;
  elapsedMs: number;
  createdAt: string;
};
type Results = {
  items: Event[];
  services: string[];
  total: number;
  counts: Record<string, number>;
};
const levels = ["INFO", "WARNING", "ERROR"];
const blank = { service: "", severity: "", search: "", from: "", to: "" };
function iso(day: string, next = false) {
  const start = new Date(day + "T00:00:00");
  if (next) start.setDate(start.getDate() + 1);
  return start.toISOString();
}
export function LogsPage() {
  const { label, number, time, can } = useOps();
  const [filters, change] = useState(blank),
    [page, setPage] = useState(1),
    [size, setSize] = useState(20);
  const [draft, setDraft] = useState("");
  const [sort, setSort] = useState<AdminTableSort>({
    columnId: "createdAt",
    direction: "descending"
  });
  const [detail, setDetail] = useState<Event>();
  const search = new URLSearchParams({
    page: String(page),
    size: String(size),
    order: sort.direction === "descending" ? "desc" : "asc",
    sort: sort.columnId
  });
  for (const [key, value] of Object.entries(filters))
    if (value) search.set(key, key === "from" || key === "to" ? iso(value, key === "to") : value);
  const apply = (delta: Partial<typeof blank>) => {
    change({ ...filters, ...delta });
    setPage(1);
  };
  return (
    <Report<Results>
      permission="system.logs.read"
      title="logs"
      description="logsDesc"
      endpoint={"logs?" + search}
      actions={
        can("audit.read") ? (
          <LinkButton href="/administration/audit-trail" variant="secondary">
            {label("audit")}
          </LinkButton>
        ) : null
      }
    >
      {({ items, services, total, counts }) => {
        const totalPages = Math.max(1, Math.ceil(total / size));
        return (
          <>
            <Metrics
              items={levels.map((key) => [
                label(key) + " · " + label("today"),
                number(counts[key] ?? 0)
              ])}
            />
            <AdminFilterBar
              hasActiveFilters={Boolean(draft) || Object.values(filters).some(Boolean)}
              onClear={() => {
                setDraft("");
                apply(blank);
              }}
              onSubmit={(event) => {
                event.preventDefault();
                apply({ search: draft.trim().slice(0, 100) });
              }}
            >
              <AdminFilterSearch
                placeholder={label("search")}
                value={draft}
                onChange={setDraft}
                onClear={() => {
                  setDraft("");
                  apply({ search: "" });
                }}
              />
              {(["service", "severity"] as const).map((key) => (
                <FilterSelectInput
                  key={key}
                  aria-label={label(key === "service" ? "service" : "level")}
                  value={filters[key]}
                  onChange={(event) => apply({ [key]: event.target.value })}
                >
                  <option value="">{label(key === "service" ? "allServices" : "allLevels")}</option>
                  {(key === "service" ? services : levels).map((value) => (
                    <option key={value} value={value}>
                      {label(value)}
                    </option>
                  ))}
                </FilterSelectInput>
              ))}
              {(["from", "to"] as const).map((key) => (
                <Field key={key} label={label(key)}>
                  <TextInput
                    type="date"
                    max={key === "from" ? filters.to : undefined}
                    min={key === "to" ? filters.from : undefined}
                    value={filters[key]}
                    onChange={(event) => {
                      if (event.target.validity.valid) apply({ [key]: event.target.value });
                    }}
                  />
                </Field>
              ))}
              <Button type="submit">{label("search")}</Button>
            </AdminFilterBar>
            <div className={styles.table}>
              <AdminDataTable
                caption={label("logs")}
                data={items}
                getRowId={(row) => row.id}
                onRowClick={setDetail}
                emptyMessage={label("noRows")}
                pagination={{
                  page,
                  pageSize: size,
                  totalItems: total,
                  totalPages,
                  hasNextPage: page < totalPages,
                  hasPreviousPage: page > 1
                }}
                onPageChange={setPage}
                onPageSizeChange={(n) => {
                  setSize(n);
                  setPage(1);
                }}
                pageSizeOptions={[10, 20, 50, 100]}
                sort={sort}
                onSort={(columnId) => {
                  setPage(1);
                  setSort({
                    columnId,
                    direction:
                      sort.columnId === columnId && sort.direction === "ascending"
                        ? "descending"
                        : "ascending"
                  });
                }}
                columns={[
                  {
                    id: "createdAt",
                    header: label("date"),
                    enableSorting: true,
                    cell: ({ row }) => time(row.original.createdAt)
                  },
                  {
                    id: "service",
                    header: label("service"),
                    enableSorting: true,
                    cell: ({ row }) => label(row.original.service)
                  },
                  {
                    id: "operation",
                    header: label("operation"),
                    enableSorting: true,
                    cell: ({ row }) => <bdi dir="ltr">{row.original.operation}</bdi>
                  },
                  {
                    id: "severity",
                    header: label("level"),
                    enableSorting: true,
                    cell: ({ row }) => <ServiceBadge status={row.original.severity} />
                  },
                  {
                    id: "status",
                    header: label("http"),
                    enableSorting: true,
                    cell: ({ row }) => row.original.status
                  },
                  {
                    id: "elapsedMs",
                    header: label("elapsed"),
                    enableSorting: true,
                    cell: ({ row }) => number(row.original.elapsedMs)
                  },
                  {
                    id: "actions",
                    cell: ({ row }) => (
                      <Button variant="secondary" onClick={() => setDetail(row.original)}>
                        {label("details")}
                      </Button>
                    )
                  }
                ]}
              />
            </div>
            {detail && (
              <AdminDialog
                open
                title={label("logDetail")}
                onClose={() => setDetail(undefined)}
                description={label(
                  detail.status >= 500
                    ? "issue"
                    : detail.status >= 400
                      ? "approach"
                      : detail.elapsedMs >= 2000
                        ? "slow"
                        : "success"
                )}
              >
                <dl className={styles.facts}>
                  {[
                    ["requestId", detail.id],
                    ["date", time(detail.createdAt)],
                    ["service", label(detail.service)],
                    ["operation", detail.operation],
                    ["http", String(detail.status)],
                    ["elapsed", number(detail.elapsedMs)]
                  ].map(([key, value]) => (
                    <div key={key}>
                      <dt>{label(key!)}</dt>
                      <dd>
                        <bdi>{value}</bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
              </AdminDialog>
            )}
          </>
        );
      }}
    </Report>
  );
}
