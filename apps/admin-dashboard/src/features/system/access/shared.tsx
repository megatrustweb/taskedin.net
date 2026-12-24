"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminDataTable } from "../../../components/data-table/admin-data-table";
import { AdminDialog } from "../../../components/admin-dialog";
import { Button, Field, LoadingState, ErrorState } from "../../../components/ui";
import { PasswordInput } from "../../../components/auth/password-input";
import { VerificationCode } from "../../../components/auth/verification-code";
import { useAuth } from "../../../lib/auth-context";
import { ApiClientError } from "../../../lib/api-client";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { enSystemAccessMessages } from "../../../i18n/messages/en/system-access";
import styles from "./access.module.css";
export { styles };
type Key = keyof typeof enSystemAccessMessages extends `system.access.${infer K}` ? K : never;
export type Proof = { password: string; code?: string };
export function useAccess() {
  const { api, staff } = useAuth();
  const { locale, t, number } = useAdminI18n();
  const label = (key: Key) => t(`system.access.${key}`);
  const allowed = (permission: string) => staff?.permissions.includes(permission) === true;
  const errorMessage = (e: unknown) => {
    if (e instanceof ApiClientError) {
      const body = e.body as { code?: string; missing?: number; minimum?: number } | null;
      if (body?.code === "ADMIN_ORIGIN_REQUIRED") return label("origin");
      if (body?.code === "VERIFICATION_FAILED") return label("invalid");
      if (body?.code === "PASSWORD_REUSE_FORBIDDEN") return label("reuse");
      if (body?.code === "STAFF_PASSWORD_UNAVAILABLE") return label("inactive");
      if (body?.code === "PASSWORD_TOO_SHORT" && typeof body.minimum === "number")
        return t("system.access.minimumLength", { count: number(body.minimum) });
      if (body?.code === "MFA_ROLE_STEP_UP") return label("roleStepUp");
      if (body?.code === "MFA_ROLE_REQUIRED") return label("roleRequired");
      if (body?.code === "MFA_ROLE_MEMBERS_PENDING" && typeof body.missing === "number")
        return t("system.access.rolePending", { missing: number(body.missing) });
      if (e.status === 409) return label("expired");
      if (e.status === 403) return t("common.errors.forbidden");
      if (e.status === 429) return label("slow");
      if (e.status === 503) return label("testFailure");
    }
    return label("error");
  };
  return { label, api, locale, allowed, write: allowed("system.write"), errorMessage };
}
export function useRead<T>(path: string) {
  const { api, label } = useAccess();
  const [value, set] = useState<T>();
  const [bad, setBad] = useState(false);
  const [tick, reload] = useState(0);
  const refresh = () => reload((v) => v + 1);
  useEffect(() => {
    let active = true;
    setBad(false);
    void api.get<T>(path).then(
      (result) => {
        if (active) set(result);
      },
      () => {
        if (active) setBad(true);
      }
    );
    return () => {
      active = false;
    };
  }, [api, path, tick]);
  const state = bad ? (
    <div className={styles.group}>
      <ErrorState message={label("error")} />
      <Button onClick={refresh}>{label("retry")}</Button>
    </div>
  ) : value === undefined ? (
    <LoadingState label={label("PENDING")} />
  ) : null;
  return { value, state, refresh, set };
}
export function Panel({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className={`panel ${styles.panel}`}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Flag({ enabled, children }: { enabled: boolean; children?: ReactNode }) {
  const { label } = useAccess();
  return (
    <span className={styles.badge} data-state={enabled ? "on" : "off"}>
      {children ?? label(enabled ? "yes" : "no")}
    </span>
  );
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={styles.facts}>
      {items.map(([title, value]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Confirm({
  title,
  description,
  children,
  validate,
  resolveError,
  submit,
  close,
  danger = false
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  validate?: (data: FormData) => string | undefined;
  resolveError?: (cause: unknown) => string | undefined;
  submit: (proof: Proof, data: FormData) => Promise<void>;
  close: () => void;
  danger?: boolean;
}) {
  const { label, errorMessage } = useAccess();
  const { state, value } = useRead<{ enabled: boolean }>("/auth/mfa");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <AdminDialog
      open
      isBusy={busy}
      title={title}
      description={description ?? label("proof")}
      onClose={close}
    >
      {state ?? (
        <form
          className={styles.group}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            const issue = validate?.(data);
            if (issue) {
              setError(issue);
              return;
            }
            setBusy(true);
            setError("");
            try {
              await submit(
                {
                  password: String(data.get("password")),
                  ...(value?.enabled ? { code: String(data.get("code")) } : {})
                },
                data
              );
              close();
            } catch (err) {
              setError(resolveError?.(err) ?? errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label={label(children ? "mine" : "password")} htmlFor="confirm-password">
            <PasswordInput
              id="confirm-password"
              name="password"
              autoComplete="current-password"
              required
              maxLength={256}
            />
          </Field>
          {children}
          {value?.enabled ? <VerificationCode recovery /> : null}
          {error ? <ErrorState message={error} /> : null}
          <div className={styles.row}>
            <Button disabled={busy} variant={danger ? "danger" : "primary"} type="submit">
              {label("confirm")}
            </Button>
            <Button disabled={busy} variant="secondary" type="button" onClick={close}>
              {label("cancel")}
            </Button>
          </div>
        </form>
      )}
    </AdminDialog>
  );
}
export function List<T extends { id: string }>({
  rows,
  columns,
  title,
  server
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  title: string;
  server?: { total: number; page: number; change: (n: number) => void };
}) {
  const { label } = useAccess();
  const [index, setIndex] = useState(1);
  const [size, setSize] = useState(server ? 25 : 10);
  const total = server?.total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const page = server?.page ?? Math.min(index, totalPages);
  return (
    <AdminDataTable
      caption={title}
      columns={columns}
      data={server ? rows : rows.slice((page - 1) * size, page * size)}
      emptyMessage={label("empty")}
      getRowId={(row) => row.id}
      onPageChange={server?.change ?? setIndex}
      pageSizeOptions={server ? [25] : undefined}
      onPageSizeChange={(n) => {
        setSize(n);
        setIndex(1);
      }}
      pagination={{
        page,
        pageSize: size,
        totalItems: total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      }}
    />
  );
}
