"use client";

import { Copy, Grid2X2, List } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import { BulkActionBar, TableIconButton } from "../../../components/data-table/admin-data-table";
import {
  AdminContentSkeleton,
  AdminResultSkeleton
} from "../../../components/shell/admin-content-skeleton";
import { useSnackbar } from "../../../components/snackbar-provider";
import { Button, ErrorState, Field, FilterSelectInput, PageHeading } from "../../../components/ui";
import { useAuth } from "../../../lib/auth-context";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { localizedPageTitle, pageBuilderStatusLabel } from "../page-builder-localization";
import type { BlockListResponse, BlockSummary, PageBuilderStatus } from "../types";
import { BlockFilters } from "./block-metadata";
import { useBlockStatus } from "./use-block-status";
import { useBlockUsage } from "./block-usage";
import { useBlockLibraryResources } from "./use-block-library-resources";
import { reconcileBlockSelection, selectedBlockKeys } from "./block-selection";
import { BlocksGrid } from "./blocks-grid";
import {
  applyBlocksRequestFailure,
  applyBlocksRequestSuccess,
  beginBlocksRequest,
  blocksViewStorageKey,
  buildBlocksLibraryQuery,
  emptyPagination,
  parseBlocksLibraryView,
  shouldShowBlocksGridSkeleton,
  type BlocksLibraryView,
  type BlocksRequestState
} from "./blocks-library-view";
import { BlocksTable } from "./blocks-table";

export function BlocksLibraryPage() {
  const { api, staff } = useAuth();
  const { usageActions, usageDialog } = useBlockUsage();
  const { canReadPages, pageOptions, previewBaseUrl } = useBlockLibraryResources();
  const { notify } = useSnackbar();
  const translator = useOptionalAdminI18n();
  const { locale, plural, t } = translator;
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [category, setCategory] = useState("");
  const [family, setFamily] = useState("");
  const [status, setStatus] = useState<PageBuilderStatus | "">("");
  const [pageFilter, setPageFilter] = useState("");
  const [page, setPage] = useState(emptyPagination.page);
  const [pageSize, setPageSize] = useState(emptyPagination.pageSize);
  const [refreshToken, setRefreshToken] = useState(0);
  const { statusActions, statusDialog } = useBlockStatus(() =>
    setRefreshToken((value) => value + 1)
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [view, setView] = useState<BlocksLibraryView>("table");
  const [viewHydrated, setViewHydrated] = useState(false);
  const [requestState, setRequestState] = useState<BlocksRequestState<BlockListResponse>>({
    data: null,
    error: null,
    identity: "",
    isLoading: false,
    requestId: 0
  });
  const nextRequestIdRef = useRef(0);
  const appliedFilterKey = `${search}\u0000${family}\u0000${category}\u0000${status}\u0000${pageFilter}`;
  const previousFilterKeyRef = useRef(appliedFilterKey);

  const query = useMemo(
    () =>
      buildBlocksLibraryQuery({
        category,
        family,
        page,
        pageFilter,
        pageSize,
        search,
        status,
        view
      }),
    [category, family, page, pageFilter, pageSize, search, status, view]
  );
  const blocks = requestState.data?.items ?? [];
  const pagination = requestState.data?.pagination ?? emptyPagination;
  const { error, isLoading } = requestState;

  useEffect(() => {
    setView(parseBlocksLibraryView(window.localStorage.getItem(blocksViewStorageKey)));
    setViewHydrated(true);
  }, []);

  useEffect(() => {
    if (!viewHydrated) return;
    const identity = `${query}\u0000${refreshToken}`;
    const requestId = nextRequestIdRef.current + 1;
    nextRequestIdRef.current = requestId;
    setRequestState((current) => beginBlocksRequest(current, identity, requestId));
    void api.pageBuilder
      .listBlocks(query)
      .then((response) => {
        if (nextRequestIdRef.current !== requestId) return;
        setRequestState((current) =>
          applyBlocksRequestSuccess(current, identity, requestId, response)
        );
        if (response.pagination.page !== page) setPage(response.pagination.page);
      })
      .catch((loadError: unknown) => {
        setRequestState((current) =>
          applyBlocksRequestFailure(current, identity, requestId, loadError)
        );
      });
  }, [api, page, query, refreshToken, viewHydrated]);

  useEffect(() => {
    const availableIds = new Set(blocks.map((block) => block.id));
    const filtersChanged = previousFilterKeyRef.current !== appliedFilterKey;
    previousFilterKeyRef.current = appliedFilterKey;
    setSelectedIds((current) => {
      const next = reconcileBlockSelection({ availableIds, filtersChanged, selectedIds: current });
      if (next.size !== current.size) return next;
      return [...next].every((id) => current.has(id)) ? current : next;
    });
  }, [appliedFilterKey, blocks]);

  useEffect(() => {
    if (searchDraft.trim() === search) return;
    const timeout = window.setTimeout(() => {
      setSearch(searchDraft.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [search, searchDraft]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setPage(1);
  }

  function clearFilters() {
    setSearchDraft("");
    setSearch("");
    setCategory("");
    setFamily("");
    setStatus("");
    setPageFilter("");
    setPage(1);
  }

  function changeView(nextView: BlocksLibraryView) {
    setView(nextView);
    window.localStorage.setItem(blocksViewStorageKey, nextView);
  }

  async function copyKeys(keys: readonly string[]) {
    try {
      if (!navigator.clipboard) throw new Error("CLIPBOARD_UNAVAILABLE");
      await navigator.clipboard.writeText(keys.join("\n"));
      notify({
        title: plural("pageBuilder.clipboard.copied", keys.length),
        tone: "success"
      });
    } catch (clipboardError) {
      notify({
        title: t("pageBuilder.clipboard.errorTitle"),
        message: localizeAdminError(clipboardError, translator, "pageBuilder.clipboard.error"),
        tone: "error"
      });
    }
  }

  if (!viewHydrated || (isLoading && !requestState.data)) {
    return <AdminContentSkeleton variant={view === "grid" ? "blocks-grid" : "blocks-list"} />;
  }

  const resultsProps = {
    blocks,
    isLoading,
    onCopyKey: (block: BlockSummary) => void copyKeys([block.key]),
    onPageChange: setPage,
    onPageSizeChange: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
    onSelectionChange: setSelectedIds,
    pagination,
    selectedIds,
    canWrite: staff?.permissions.includes("blocks.write") ?? false,
    statusActions,
    usageActions
  };

  return (
    <div className="pages-manager blocks-library-page">
      <PageHeading
        description={t("pageBuilder.blocks.list.description")}
        title={t("pageBuilder.blocks.list.title")}
      />
      {error ? (
        <div className="stack">
          <ErrorState message={t("pageBuilder.blocks.list.error")} />
          <Button onClick={() => setRefreshToken((current) => current + 1)} type="button">
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : null}
      <AdminFilterBar
        hasActiveFilters={Boolean(searchDraft || category || family || status || pageFilter)}
        onClear={clearFilters}
        onSubmit={applySearch}
        trailingActions={
          <div aria-label={t("pageBuilder.blocks.view")} className="admin-view-toggle" role="group">
            <TableIconButton
              aria-pressed={view === "table"}
              icon={<List aria-hidden size={18} />}
              label={t("pageBuilder.blocks.tableView")}
              onClick={() => changeView("table")}
            />
            <TableIconButton
              aria-pressed={view === "grid"}
              icon={<Grid2X2 aria-hidden size={18} />}
              label={t("pageBuilder.blocks.gridView")}
              onClick={() => changeView("grid")}
            />
          </div>
        }
      >
        <AdminFilterSearch
          onChange={setSearchDraft}
          onClear={() => {
            setSearchDraft("");
            setSearch("");
            setPage(1);
          }}
          placeholder={t("pageBuilder.blocks.filters.search")}
          value={searchDraft}
        />
        <BlockFilters
          categories={requestState.data?.categories ?? []}
          category={category}
          family={family}
          onCategory={(value) => {
            setCategory(value);
            setPage(1);
          }}
          onFamily={(value) => {
            setFamily(value);
            setPage(1);
          }}
        />
        <Field className="filter-select-field" label={t("pageBuilder.table.status")}>
          <FilterSelectInput
            onChange={(event) => {
              setStatus(event.target.value as PageBuilderStatus | "");
              setPage(1);
            }}
            value={status}
          >
            <option value="">{t("pageBuilder.blocks.filters.allStatuses")}</option>
            {(["ACTIVE", "DRAFT", "ARCHIVED"] as const).map((value) => (
              <option key={value} value={value}>
                {pageBuilderStatusLabel(value, translator)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        {canReadPages ? (
          <Field className="filter-select-field" label={t("pageBuilder.blocks.filters.page")}>
            <FilterSelectInput
              onChange={(event) => {
                setPageFilter(event.target.value);
                setPage(1);
              }}
              value={pageFilter}
            >
              <option value="">{t("pageBuilder.blocks.filters.allPages")}</option>
              {pageOptions.map((pageOption) => (
                <option key={pageOption.id} value={pageOption.id}>
                  {localizedPageTitle(pageOption, locale)}
                </option>
              ))}
            </FilterSelectInput>
          </Field>
        ) : null}
      </AdminFilterBar>
      <section className="panel pages-table-panel">
        {shouldShowBlocksGridSkeleton({ blocks, isLoading, view }) ? (
          <AdminResultSkeleton variant="blocks-grid" />
        ) : view === "grid" ? (
          <BlocksGrid {...resultsProps} previewBaseUrl={previewBaseUrl} />
        ) : (
          <BlocksTable {...resultsProps} />
        )}
      </section>
      {statusDialog}
      {usageDialog}
      <BulkActionBar count={selectedIds.size} onClear={() => setSelectedIds(new Set())}>
        <Button onClick={() => void copyKeys(selectedBlockKeys(blocks, selectedIds))} type="button">
          <Copy aria-hidden size={17} /> {t("pageBuilder.actions.copySelectedBlockKeys")}
        </Button>
      </BulkActionBar>
    </div>
  );
}
