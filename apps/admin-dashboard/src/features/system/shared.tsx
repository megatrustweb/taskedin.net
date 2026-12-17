"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { RefreshCw } from "lucide-react";
import { AdminDataTable, type AdminTableSort } from "../../components/data-table/admin-data-table";
import { Badge, Button, ErrorState, LoadingState, PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { enMessages, type AdminMessageKey } from "../../i18n/messages/catalog";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { ApiClientError } from "../../lib/api-client";
import styles from "./operations.module.css";

export { styles };
export function useOps() {
  const { api, staff } = useAuth();
  const { date, number, t, locale } = useAdminI18n();
  const label = (value: string) => {
    const key = "ops." + value;
    return Object.hasOwn(enMessages, key) ? t(key as AdminMessageKey) : value;
  };
  const time = (value: string | null | undefined) =>
    value ? date(value, { dateStyle: "medium", timeStyle: "short" }) : "—";
  const bytes = (size: number | null) =>
    size === null
      ? label("notReported")
      : number(size / 1048576, { maximumFractionDigits: 2 }) + " MB";
  const can = (key: string) => hasPermission(staff, key);
  const failure = (e: unknown) =>
    e instanceof ApiClientError && e.status === 403
      ? t("common.errors.forbidden")
      : e instanceof ApiClientError && e.status === 409
        ? label("conflict")
        : label("failedCheck");
  return { api, label, time, number, bytes, can, locale, failure, t, owner: staff?.id };
}

export function ServiceBadge({ status }: { status: string }) {
  const { label } = useOps();
  const good = ["ready", "SUCCESS", "verified", "enabled", "ACCEPTED"];
  const warn = [
    "WARNING",
    "ERROR",
    "corrupt",
    "offline",
    "unavailable",
    "FAILED",
    "incomplete",
    "stale",
    "missing",
    "mismatch",
    "overdue",
    "failed"
  ];
  return (
    <Badge tone={good.includes(status) ? "green" : warn.includes(status) ? "orange" : "neutral"}>
      {label(status)}
    </Badge>
  );
}
export function Metrics({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={styles.cards}>
      {items.map(([name, value]) => (
        <div className={"panel " + styles.metric} key={name}>
          <dt className="muted">{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Report<T>({
  title,
  description,
  endpoint,
  children,
  actions,
  permission = "system.read"
}: {
  title: string;
  description: string;
  endpoint: string;
  children: (value: T, reload: () => void) => ReactNode;
  actions?: ReactNode;
  permission?: string;
}) {
  const { api, owner, can, label, failure, t } = useOps();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ id: string; value?: T; error?: unknown }>();
  const allowed = can("system.read") && can(permission);
  const id = JSON.stringify([owner, endpoint, revision]);
  const reload = () => setRevision((v) => v + 1);
  useEffect(() => {
    if (!allowed) return;
    let active = true;
    api.get<T>("/system/" + endpoint).then(
      (value) => {
        if (active) setResult({ id, value });
      },
      (error) => {
        if (active) setResult({ id, error });
      }
    );
    return () => {
      active = false;
    };
  }, [api, allowed, endpoint, id]);
  if (!allowed) return <ErrorState message={t("common.errors.forbidden")} />;
  const pending = result?.id !== id;
  return (
    <div className={styles.page}>
      <PageHeading
        title={label(title)}
        description={label(description)}
        actions={
          <div className="actions">
            {actions}
            <Button variant="secondary" type="button" onClick={reload} disabled={pending}>
              <RefreshCw size={16} aria-hidden />
              {label(title === "overview" ? "check" : "refresh")}
            </Button>
          </div>
        }
      />
      {pending ? (
        <LoadingState />
      ) : result.value === undefined ? (
        <ErrorState message={failure(result.error)} />
      ) : (
        children(result.value, reload)
      )}
    </div>
  );
}

export function LocalTable<T>({
  title,
  columns,
  rows,
  rowId,
  click
}: {
  title: string;
  columns: ColumnDef<T>[];
  rows: T[];
  rowId: (value: T) => string;
  click?: (value: T) => void;
}) {
  const [size, setSize] = useState(10),
    [index, setIndex] = useState(1);
  const [sort, setSort] = useState<AdminTableSort>();
  const { label, locale } = useOps();
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    page = Math.min(index, pages);
  const sorted = sort
    ? [...rows].sort((a, b) => {
        const key = sort.columnId as keyof T;
        return (
          (sort.direction === "ascending" ? 1 : -1) *
          String(a[key] ?? "").localeCompare(String(b[key] ?? ""), locale, { numeric: true })
        );
      })
    : rows;
  return (
    <div className={styles.table}>
      <AdminDataTable
        caption={label(title)}
        columns={columns}
        data={sorted.slice((page - 1) * size, page * size)}
        emptyMessage={label("noRows")}
        getRowId={rowId}
        onRowClick={click}
        pagination={{
          page,
          pageSize: size,
          totalPages: pages,
          totalItems: rows.length,
          hasPreviousPage: page > 1,
          hasNextPage: page < pages
        }}
        sort={sort}
        onSort={(columnId) => {
          setIndex(1);
          setSort({
            columnId,
            direction:
              sort?.columnId === columnId && sort.direction === "ascending"
                ? "descending"
                : "ascending"
          });
        }}
        onPageChange={setIndex}
        onPageSizeChange={(n) => {
          setIndex(1);
          setSize(n);
        }}
      />
    </div>
  );
}
