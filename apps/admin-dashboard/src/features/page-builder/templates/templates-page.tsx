"use client";

import { Archive, Plus, RotateCcw } from "lucide-react";
import { pagePurposeValues } from "@taskedin/shared-types-validation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { useSnackbar } from "../../../components/snackbar-provider";
import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import { BulkActionBar } from "../../../components/data-table/admin-data-table";
import {
  AdminContentSkeleton,
  shouldShowInitialAdminListSkeleton
} from "../../../components/shell/admin-content-skeleton";
import {
  Button,
  ErrorState,
  Field,
  FilterSelectInput,
  LinkButton,
  PageHeading
} from "../../../components/ui";
import { hasPermission } from "../../../lib/rbac";
import { useAuth } from "../../../lib/auth-context";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import type { PageBuilderStatus, PagePurpose, PaginationMeta, TemplateSummary } from "../types";
import { TemplatesTable } from "./templates-table";
import {
  pageBuilderStatusLabel,
  pagePurposeLabel,
  templateKindLabel
} from "../page-builder-localization";

const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false
};

export function TemplatesPage() {
  const { api, staff } = useAuth();
  const canWrite = hasPermission(staff, "templates.write");
  const { notify } = useSnackbar();
  const translator = useOptionalAdminI18n();
  const { plural, t } = translator;
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [purpose, setPurpose] = useState<PagePurpose | "">("");
  const [status, setStatus] = useState<PageBuilderStatus | "">("");
  const [kind, setKind] = useState<"SYSTEM" | "CUSTOM" | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [refreshToken, setRefreshToken] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (search) params.set("search", search);
    if (purpose) params.set("purpose", purpose);
    if (status) params.set("status", status);
    if (kind) params.set("kind", kind);
    return `?${params.toString()}`;
  }, [kind, page, pageSize, purpose, search, status]);

  const selectedTemplates = useMemo(
    () => templates.filter((template) => selectedIds.has(template.id)),
    [selectedIds, templates]
  );

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.pageBuilder
      .listTemplates(query)
      .then((response) => {
        if (!active) return;
        setTemplates(response.items);
        setPagination(response.pagination);
        if (response.pagination.page !== page) setPage(response.pagination.page);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, translator, "pageBuilder.templates.error.load"));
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
  }, [api, page, query, refreshToken]);

  useEffect(() => {
    const availableIds = new Set(templates.map((template) => template.id));
    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => availableIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [templates]);

  useEffect(() => {
    if (searchDraft.trim() === search) return;
    const timeout = window.setTimeout(() => {
      setSearch(searchDraft.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [search, searchDraft]);

  async function run(template: TemplateSummary, action: () => Promise<void>) {
    setBusyIds((current) => new Set(current).add(template.id));
    setError(null);
    try {
      await action();
      setRefreshToken((current) => current + 1);
    } catch (actionError) {
      setError(localizeAdminError(actionError, translator, "pageBuilder.templates.error.update"));
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(template.id);
        return next;
      });
    }
  }

  async function bulkSetStatus(
    nextStatus: "ACTIVE" | "ARCHIVED",
    targets: readonly TemplateSummary[] = selectedTemplates
  ) {
    const actionable = targets.filter((template) => template.status !== nextStatus);
    if (actionable.length === 0) {
      notify({ title: t("pageBuilder.templates.bulk.noChanges"), tone: "info" });
      return;
    }

    setIsBulkWorking(true);
    const failedIds = new Set<string>();
    let successCount = 0;
    for (const template of actionable) {
      try {
        await api.pageBuilder.setTemplateStatus(template.id, {
          status: nextStatus,
          expectedVersion: template.version
        });
        successCount += 1;
      } catch {
        failedIds.add(template.id);
      }
    }
    setSelectedIds(failedIds);
    setRefreshToken((current) => current + 1);
    setIsBulkWorking(false);
    notify({
      title: plural(
        nextStatus === "ACTIVE"
          ? "pageBuilder.templates.bulk.activated"
          : "pageBuilder.templates.bulk.archived",
        successCount
      ),
      message: failedIds.size
        ? plural("pageBuilder.templates.bulk.failed", failedIds.size)
        : undefined,
      tone: failedIds.size ? "warning" : "success"
    });
  }

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setSearchDraft("");
    setPurpose("");
    setStatus("");
    setKind("");
    setPage(1);
  }

  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading })) {
    return <AdminContentSkeleton variant="templates-list" />;
  }

  return (
    <div className="pages-manager templates-page">
      <PageHeading
        actions={
          canWrite && (
            <LinkButton href="/pages/templates/new">
              <Plus aria-hidden size={18} /> {t("pageBuilder.actions.createTemplate")}
            </LinkButton>
          )
        }
        description={t("pageBuilder.templates.description")}
        title={t("pageBuilder.templates.title")}
      />
      {error ? <ErrorState message={error} /> : null}
      <AdminFilterBar
        hasActiveFilters={Boolean(searchDraft || purpose || kind || status)}
        onClear={clearFilters}
        onSubmit={applySearch}
      >
        <AdminFilterSearch
          onChange={setSearchDraft}
          onClear={() => {
            setSearchDraft("");
            setSearch("");
            setPage(1);
          }}
          placeholder={t("pageBuilder.templates.filters.search")}
          value={searchDraft}
        />
        <Field className="filter-select-field" label={t("pageBuilder.templates.filters.purpose")}>
          <FilterSelectInput
            onChange={(event) => {
              setPurpose(event.target.value as PagePurpose | "");
              setPage(1);
            }}
            value={purpose}
          >
            <option value="">{t("pageBuilder.templates.filters.allPurposes")}</option>
            {pagePurposeValues.map((value) => (
              <option key={value} value={value}>
                {pagePurposeLabel(value, translator)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("pageBuilder.templates.filters.kind")}>
          <FilterSelectInput
            onChange={(event) => {
              setKind(event.target.value as "SYSTEM" | "CUSTOM" | "");
              setPage(1);
            }}
            value={kind}
          >
            <option value="">{t("pageBuilder.templates.filters.allKinds")}</option>
            <option value="SYSTEM">{templateKindLabel(true, translator)}</option>
            <option value="CUSTOM">{templateKindLabel(false, translator)}</option>
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("pageBuilder.templates.filters.status")}>
          <FilterSelectInput
            onChange={(event) => {
              setStatus(event.target.value as PageBuilderStatus | "");
              setPage(1);
            }}
            value={status}
          >
            <option value="">{t("pageBuilder.templates.filters.allStatuses")}</option>
            {(["ACTIVE", "DRAFT", "ARCHIVED"] as const).map((value) => (
              <option key={value} value={value}>
                {pageBuilderStatusLabel(value, translator)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      <section className="panel pages-table-panel">
        <TemplatesTable
          busyIds={busyIds}
          isLoading={isLoading}
          canWrite={canWrite}
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          onSelectionChange={setSelectedIds}
          onStatusChange={(template, nextStatus) =>
            void run(template, async () => {
              await api.pageBuilder.setTemplateStatus(template.id, {
                status: nextStatus,
                expectedVersion: template.version
              });
              notify({
                title: t(
                  nextStatus === "ARCHIVED"
                    ? "pageBuilder.templates.feedback.archived"
                    : "pageBuilder.templates.feedback.activated"
                ),
                tone: "success"
              });
            })
          }
          pagination={pagination}
          selectedIds={selectedIds}
          templates={templates}
        />
      </section>
      <BulkActionBar
        count={canWrite ? selectedIds.size : 0}
        onClear={() => setSelectedIds(new Set())}
      >
        <Button disabled={isBulkWorking} onClick={() => void bulkSetStatus("ACTIVE")} type="button">
          <RotateCcw aria-hidden size={17} /> {t("pageBuilder.actions.activate")}
        </Button>
        <Button
          disabled={isBulkWorking}
          onClick={() => void bulkSetStatus("ARCHIVED")}
          type="button"
          variant="secondary"
        >
          <Archive aria-hidden size={17} /> {t("common.actions.archive")}
        </Button>
      </BulkActionBar>
    </div>
  );
}
