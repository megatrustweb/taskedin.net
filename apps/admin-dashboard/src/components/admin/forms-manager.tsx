"use client";

import { RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { FormSubmission } from "../../lib/types";
import { AdminFilterBar, AdminFilterSearch } from "../admin-filter-bar";
import { BidiIsolate } from "../bidi-isolate";
import { AdminDataTable } from "../data-table/admin-data-table";
import { Button, ErrorState, Field, FilterSelectInput, PageHeading } from "../ui";
import { requestTypeLabel, type RequestStatusFilter } from "./forms-manager-helpers";
import { requestInboxColumns } from "./request-inbox-columns";
import {
  inboxFilterOptions,
  initialQuery,
  reconcileInboxQuery,
  queryInbox,
  type InboxQuery
} from "./request-inbox-query";
import { RequestStatusDialog, RequestStatusOptions, syncLabel } from "./request-inbox-status";
import { RequestExportAction } from "./request-export-action";
import styles from "./request-inbox-layout.module.css";

export {
  filterRequestsByStatus,
  requestTypeLabel,
  requestTypeValidationKey
} from "./forms-manager-helpers";
export { RequestDetailManager } from "./request-detail-manager";
export { RequestTypesManager } from "./request-types-manager";

export function RequestsManager() {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  if (!hasPermission(staff, "forms.read"))
    return <ErrorState message={t("common.errors.forbidden")} />;
  return <RequestInbox key={staff?.id} canWrite={hasPermission(staff, "forms.write")} />;
}

function RequestInbox({ canWrite }: Readonly<{ canWrite: boolean }>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [items, setItems] = useState<FormSubmission[]>([]);
  const [query, setQuery] = useState(initialQuery);
  const [editing, setEditing] = useState<FormSubmission>();
  const [savedId, setSavedId] = useState<string>();
  const [exported, setExported] = useState(false);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(undefined);
    setSavedId(undefined);
    setEditing(undefined);
    void api
      .submissions()
      .then((rows) => {
        if (!active) return;
        setItems(rows);
        setQuery((current) => reconcileInboxQuery(rows, current));
      })
      .catch((cause: unknown) => {
        if (active) setError(localizeAdminError(cause, i18n, "forms.errors.loadRequests"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, i18n, attempt]);

  const options = useMemo(() => inboxFilterOptions(items, locale), [items, locale]);
  const result = useMemo(() => queryInbox(items, query, locale), [items, query, locale]);
  const columns = useMemo(
    () =>
      requestInboxColumns(
        i18n,
        canWrite && !loading
          ? (item) => {
              setSavedId(undefined);
              setEditing(item);
            }
          : undefined
      ),
    [i18n, locale, canWrite, loading]
  );
  const { search, status, typeId, sync, sort } = query;
  const active = Boolean(search.trim() || typeId || status !== "ALL" || sync);
  function filter(change: Partial<InboxQuery>) {
    setQuery((current) => ({ ...current, page: 1, ...change }));
  }
  function refresh() {
    setAttempt((value) => value + 1);
  }

  return (
    <div className={`pages-manager ${styles.inbox}`}>
      <PageHeading
        description={t("forms.requests.description")}
        title={t("forms.requests.title")}
        actions={
          <>
            <Button type="button" variant="secondary" disabled={loading} onClick={refresh}>
              <RefreshCcw size={17} aria-hidden />
              {t("forms.inbox.refresh")}
            </Button>
            {hasPermission(staff, "forms.export") ? (
              <RequestExportAction onExportChange={setExported} />
            ) : null}
          </>
        }
      />
      {exported && (
        <div className="notice success" role="status">
          {t("forms.export.generated")}
        </div>
      )}
      {savedId && (
        <div className="notice success" role="status">
          {t("forms.requests.feedback.statusUpdated")}{" "}
          <BidiIsolate kind="technical">{savedId}</BidiIsolate>
        </div>
      )}
      <AdminFilterBar
        hasActiveFilters={active || sort !== initialQuery.sort}
        onSubmit={(event) => event.preventDefault()}
        onClear={() => setQuery({ ...initialQuery, pageSize: query.pageSize })}
      >
        <AdminFilterSearch
          value={search}
          placeholder={t("forms.inbox.search")}
          onClear={() => filter({ search: "" })}
          onChange={(value) => filter({ search: value.slice(0, 256) })}
        />
        <Field className="filter-select-field" label={t("forms.requestDetail.fields.type")}>
          <FilterSelectInput
            value={typeId}
            onChange={(event) => filter({ typeId: event.target.value })}
          >
            <option value="">{t("forms.inbox.allTypes")}</option>
            {options.types.map((type) => (
              <option key={type.id} value={type.id}>
                {requestTypeLabel(type, locale)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("forms.requests.filters.status")}>
          <FilterSelectInput
            value={status}
            onChange={(event) => filter({ status: event.target.value as RequestStatusFilter })}
          >
            <option value="ALL">{t("forms.requests.filters.all")}</option>
            <RequestStatusOptions />
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("forms.requestDetail.fields.odoo")}>
          <FilterSelectInput
            value={sync}
            onChange={(event) => filter({ sync: event.target.value })}
          >
            <option value="">{t("forms.inbox.allSync")}</option>
            {options.sync.map((status) => (
              <option key={status} value={status}>
                {syncLabel(status, i18n)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      {error ? (
        <div className="row" role="alert">
          <ErrorState message={error} />
          <Button type="button" variant="secondary" onClick={refresh}>
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : (
        <section className="panel pages-table-panel">
          <AdminDataTable
            caption={t("forms.requests.title")}
            columns={columns}
            data={result.items}
            emptyMessage={
              active ? t("content.collection.noResults") : t("forms.requests.empty.description")
            }
            getRowId={(item) => item.id}
            isLoading={loading}
            pagination={result.pagination}
            onPageChange={(page) => filter({ page })}
            onPageSizeChange={(pageSize) => filter({ pageSize })}
            sort={sort}
            onSort={(columnId) =>
              filter({
                sort: {
                  columnId,
                  direction:
                    columnId === sort.columnId && sort.direction === "ascending"
                      ? "descending"
                      : "ascending"
                }
              })
            }
          />
        </section>
      )}
      {canWrite && editing && (
        <RequestStatusDialog
          item={editing}
          onClose={() => setEditing(undefined)}
          onSaved={(updated) => {
            setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
            setSavedId(updated.id);
            setEditing(undefined);
          }}
        />
      )}
    </div>
  );
}
