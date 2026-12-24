"use client";

import { Archive, Ban, Megaphone, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { BulkActionBar } from "../../components/data-table/admin-data-table";
import {
  AdminContentSkeleton,
  shouldShowInitialAdminListSkeleton
} from "../../components/shell/admin-content-skeleton";
import { useSnackbar } from "../../components/snackbar-provider";
import { Button, ErrorState, LinkButton, PageHeading } from "../../components/ui";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { parsePopupsQuery, serializePopupsQuery, type PopupsQueryState } from "./popups-query";
import { popupCopyNames } from "./popup-copy-name";
import { PopupDeleteDialog } from "./popup-delete-dialog";
import { PopupsFilters } from "./popups-filters";
import { PopupsTable, type PopupActionKind } from "./popups-table";
import { PopupOverlapNotice } from "./popup-overlap-notice";
import { usePopupTargetConflicts } from "./use-popup-target-conflicts";
import type { PopupCampaignDetail, PopupCampaignSummary, PopupPaginationMeta } from "./types";
import {
  localizedPopupAction,
  localizedPopupName,
  popupActionErrorKey
} from "./popup-localization";

const emptyPagination: PopupPaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false
};

type ManagedAction = Exclude<PopupActionKind, "preview" | "edit">;
type LifecycleAction = Exclude<ManagedAction, "duplicate">;

export function PopupsPage() {
  const { api, staff } = useAuth();
  const i18n = useOptionalAdminI18n();
  const { locale, plural, t } = i18n;
  const { notify } = useSnackbar();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const query = useMemo(() => parsePopupsQuery(new URLSearchParams(queryString)), [queryString]);
  const [searchDraft, setSearchDraft] = useState(query.q);
  const [popups, setPopups] = useState<PopupCampaignSummary[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<PopupCampaignSummary | null>(null);
  const [pagination, setPagination] = useState(emptyPagination);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [activated, setActivated] = useState<PopupCampaignDetail | null>(null);
  const overlaps = usePopupTargetConflicts({
    api: api.popups,
    campaignId: activated?.id,
    enabled: !!activated,
    revision: activated?.version,
    targetMode: activated?.targetMode ?? "ALL_PAGES",
    targetPageIds: activated?.targetPageIds ?? []
  });
  const canWrite = hasPermission(staff, "popups.write");
  const canPublish = hasPermission(staff, "popups.publish");

  const navigate = useCallback(
    (next: PopupsQueryState) => {
      router.replace(`/popups?${serializePopupsQuery(next)}`, { scroll: false });
    },
    [router]
  );

  useEffect(() => setSearchDraft(query.q), [query.q]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.popups
      .list(`?${serializePopupsQuery(query)}`)
      .then((response) => {
        if (!active) return;
        setPopups(response.items);
        setPagination(response.pagination);
        if (response.pagination.page !== query.page)
          navigate({ ...query, page: response.pagination.page });
      })
      .catch((reason: unknown) => {
        if (active) setError(localizeAdminError(reason, i18n, "popups.errors.loadList"));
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
  }, [api, i18n, navigate, query, refresh]);

  useEffect(() => {
    const available = new Set(popups.map(({ id }) => id));
    setSelectedIds((current) => new Set([...current].filter((id) => available.has(id))));
  }, [popups]);

  const selected = useMemo(
    () => popups.filter(({ id }) => selectedIds.has(id)),
    [popups, selectedIds]
  );

  async function run(popup: PopupCampaignSummary, action: ManagedAction) {
    const popupName = localizedPopupName(locale, popup, t("common.values.unavailable"));
    setActivated(null);
    setBusyIds((current) => new Set(current).add(popup.id));
    setError(null);
    try {
      if (action === "duplicate") {
        const result = await api.popups.duplicate(popup.id, {
          ...popupCopyNames(popup),
          expectedVersion: popup.version
        });
        notify({ title: t("popups.feedback.duplicated"), tone: "success" });
        router.push(`/popups/${result.id}`);
        return;
      }
      await performAction(action, popup);
      notify({
        title: t("popups.feedback.namedComplete", {
          action: localizedPopupAction(action, i18n),
          name: popupName
        }),
        tone: "success"
      });
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(
        localizeAdminError(
          reason,
          i18n,
          action === "duplicate" ? "popups.errors.duplicate" : popupActionErrorKey(action)
        )
      );
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(popup.id);
        return next;
      });
    }
  }

  async function performAction(action: LifecycleAction, popup: PopupCampaignSummary) {
    const version = { expectedVersion: popup.version };
    if (action === "activate") setActivated(await api.popups.activate(popup.id, version));
    else if (action === "deactivate") await api.popups.deactivate(popup.id, version);
    else if (action === "archive") await api.popups.archive(popup.id, version);
    else if (action === "reset") await api.popups.resetDismissal(popup.id, version);
    else await api.popups.remove(popup.id, popup.version);
  }

  async function bulk(action: "deactivate" | "archive") {
    setActivated(null);
    const failed = new Set<string>();
    let succeeded = 0;
    setBusyIds(new Set(selected.map(({ id }) => id)));
    for (const popup of selected) {
      try {
        await performAction(action, popup);
        succeeded += 1;
      } catch {
        failed.add(popup.id);
      }
    }
    setBusyIds(new Set());
    setSelectedIds(failed);
    setRefresh((value) => value + 1);
    notify({
      title: plural("popups.feedback.updatedCount", succeeded),
      message: failed.size ? plural("popups.feedback.failedCount", failed.size) : undefined,
      tone: failed.size ? "warning" : "success"
    });
  }

  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading })) {
    return <AdminContentSkeleton variant="popups-list" />;
  }

  const canBulkDeactivate =
    canWrite && selected.length > 0 && selected.every(({ status }) => status === "ACTIVE");
  const canBulkArchive =
    canWrite && selected.length > 0 && selected.every(({ status }) => status !== "ARCHIVED");

  return (
    <div className="pages-manager popups-page">
      {deleteTarget && (
        <PopupDeleteDialog
          popup={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void run(deleteTarget, "delete")}
        />
      )}
      <PageHeading
        actions={
          canWrite ? (
            <LinkButton href="/popups/new">
              <Plus aria-hidden size={18} /> {t("popups.actions.add")}
            </LinkButton>
          ) : undefined
        }
        description={t("popups.list.description")}
        title={t("popups.list.title")}
      />
      {error ? <ErrorState message={error} /> : null}
      {activated ? (
        <PopupOverlapNotice conflicts={overlaps.conflicts} error={overlaps.error} />
      ) : null}
      <PopupsFilters
        navigate={navigate}
        onSearchDraftChange={setSearchDraft}
        query={query}
        searchDraft={searchDraft}
      />
      <section className="panel pages-table-panel">
        <PopupsTable
          busyIds={busyIds}
          canPublish={canPublish}
          canWrite={canWrite}
          isLoading={isLoading}
          onAction={(action, popup) =>
            action === "delete" ? setDeleteTarget(popup) : void run(popup, action)
          }
          onPageChange={(page) => navigate({ ...query, page })}
          onPageSizeChange={(pageSize) =>
            navigate({ ...query, pageSize: pageSize as PopupsQueryState["pageSize"], page: 1 })
          }
          onSelectionChange={setSelectedIds}
          pagination={pagination}
          popups={popups}
          selectedIds={selectedIds}
        />
      </section>
      <BulkActionBar count={selectedIds.size} onClear={() => setSelectedIds(new Set())}>
        <Button
          disabled={!canBulkDeactivate}
          onClick={() => void bulk("deactivate")}
          type="button"
          variant="secondary"
        >
          <Ban aria-hidden size={17} /> {t("popups.actions.deactivate")}
        </Button>
        <Button
          disabled={!canBulkArchive}
          onClick={() => void bulk("archive")}
          type="button"
          variant="secondary"
        >
          <Archive aria-hidden size={17} /> {t("popups.actions.archive")}
        </Button>
      </BulkActionBar>
      {popups.length === 0 && !isLoading ? (
        <p className="sr-only">
          <Megaphone aria-hidden /> {t("popups.list.emptyAccessible")}
        </p>
      ) : null}
    </div>
  );
}
