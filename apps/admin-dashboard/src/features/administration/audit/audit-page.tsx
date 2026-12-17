"use client";

import type { AdminAuditDetail, AdminAuditSummary } from "@taskedin/shared-types-validation";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AdminContentSkeleton,
  shouldShowInitialAdminListSkeleton
} from "../../../components/shell/admin-content-skeleton";
import { ErrorState, PageHeading } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { PaginationMeta } from "../../../lib/types";
import { AuditDetailDialog } from "./audit-detail-dialog";
import { AuditFilters } from "./audit-filters";
import { AuditTable } from "./audit-table";
import {
  localDateBoundaryIso,
  parseAuditQuery,
  serializeAuditQuery,
  type AuditQueryState
} from "./query";

const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 0,
  hasPreviousPage: false,
  hasNextPage: false
};

export function AuditPage() {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const query = useMemo(() => parseAuditQuery(new URLSearchParams(queryString)), [queryString]);
  const canRead = hasPermission(staff, "audit.read");
  const [events, setEvents] = useState<AdminAuditSummary[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminAuditDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const navigate = useCallback(
    (next: AuditQueryState) => {
      router.replace(`/administration/audit-trail?${serializeAuditQuery(next)}`, { scroll: false });
    },
    [router]
  );

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.auditAdministration
      .listAudit({
        ...(query.actorId ? { actorId: query.actorId } : {}),
        ...(query.action ? { action: query.action } : {}),
        ...(query.entityType ? { entityType: query.entityType } : {}),
        ...(query.entityId ? { entityId: query.entityId } : {}),
        ...(query.from ? { from: localDateBoundaryIso(query.from, "start") } : {}),
        ...(query.to ? { to: localDateBoundaryIso(query.to, "end") } : {}),
        sortBy: query.sortBy,
        sortDirection: query.sortDirection,
        page: query.page,
        pageSize: query.pageSize
      })
      .then((response) => {
        if (!active) return;
        setEvents(response.items);
        setPagination({
          page: response.page,
          pageSize: response.pageSize,
          totalItems: response.total,
          totalPages: response.totalPages,
          hasPreviousPage: response.page > 1,
          hasNextPage: response.page < response.totalPages
        });
        if (response.totalPages > 0 && response.page > response.totalPages)
          navigate({ ...query, page: response.totalPages });
      })
      .catch((reason) => {
        if (active) setError(localizeAdminError(reason, i18n, "administration.audit.errors.load"));
      })
      .finally(() => {
        if (active) {
          setHasLoaded(true);
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [api, canRead, i18n, navigate, query]);

  useEffect(() => {
    if (!canRead || !query.detail) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    void api.auditAdministration
      .getAuditEvent(query.detail)
      .then((event) => {
        if (active) setDetail(event);
      })
      .catch((reason) => {
        if (active)
          setDetailError(
            localizeAdminError(reason, i18n, "administration.audit.errors.loadDetail")
          );
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, i18n, query.detail]);

  if (!canRead) return <ErrorState message={t("common.errors.forbidden")} />;
  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading }))
    return <AdminContentSkeleton variant="pages-list" />;
  return (
    <div className="pages-manager">
      <PageHeading
        description={t("administration.audit.description")}
        title={t("administration.audit.title")}
      />
      {error ? <ErrorState message={error} /> : null}
      <AuditFilters onChange={navigate} query={query} />
      <section className="panel pages-table-panel">
        <AuditTable
          sort={{
            columnId: query.sortBy ?? "createdAt",
            direction: query.sortDirection === "asc" ? "ascending" : "descending"
          }}
          onSort={(column) =>
            navigate({
              ...query,
              detail: "",
              page: 1,
              sortBy: column as AuditQueryState["sortBy"],
              sortDirection:
                (query.sortBy ?? "createdAt") === column && query.sortDirection === "asc"
                  ? "desc"
                  : "asc"
            })
          }
          events={events}
          isLoading={isLoading}
          onOpen={(event) => navigate({ ...query, detail: event.id })}
          onPageChange={(page) => navigate({ ...query, page, detail: "" })}
          onPageSizeChange={(pageSize) =>
            navigate({
              ...query,
              page: 1,
              pageSize: pageSize as AuditQueryState["pageSize"],
              detail: ""
            })
          }
          pagination={pagination}
        />
      </section>
      <AuditDetailDialog
        detail={detail}
        error={detailError}
        isLoading={detailLoading}
        onClose={() => navigate({ ...query, detail: "" })}
        open={Boolean(query.detail)}
      />
    </div>
  );
}
