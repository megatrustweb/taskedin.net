"use client";

import { usePublishedSiteUrl } from "../../../components/shell/site-context";
import { Plus, Send, Undo2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { BulkActionBar } from "../../../components/data-table/admin-data-table";
import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import {
  pagesPageSizeOptions,
  parsePagesQuery,
  serializePagesQuery,
  type EditorialTaxonomyFilters,
  type PagesQueryState
} from "../../../components/pages/pages-query";
import { usePageDeletion } from "../deletion/use-page-deletion";
import { PagesTable } from "../../../components/pages/pages-table";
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
import { useAuth } from "../../../lib/auth-context";
import { pageListAccess } from "./editorial-access";
import { configuredPublicSiteUrl } from "../../../features/page-builder/preview-links";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { CmsPage, PageStatus, PaginationMeta } from "../../../lib/types";
import { localizedPageStatus } from "../../../components/pages/page-localization";
import { scopePaths, type PageListScope } from "./editorial-paths";
import { EditorialPageFilters } from "./editorial-page-filters";
import { PageStructureFilters, type SourceTemplateOption } from "./page-structure-filters";

const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false
};

export function PagesList({
  initialStatus = "",
  scope = "general"
}: Readonly<{
  initialStatus?: PageStatus | "";
  scope?: PageListScope;
}>) {
  return (
    <Suspense fallback={<AdminContentSkeleton variant="pages-list" />}>
      <PagesManager initialStatus={initialStatus} scope={scope} />
    </Suspense>
  );
}

function PagesManager({
  initialStatus,
  scope
}: Readonly<{ initialStatus: PageStatus | ""; scope: PageListScope }>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { canCreate, canPublish, canDelete, canAddFeature, canAddBlog } = pageListAccess(
    staff,
    scope
  );
  const canListTemplates = scope === "general" && staff?.permissions.includes("templates.read");
  const canReadSettings = staff?.permissions.includes("settings.read");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const query = useMemo(
    () => parsePagesQuery(new URLSearchParams(searchParamsKey), initialStatus, scope),
    [initialStatus, scope, searchParamsKey]
  );
  const queryString = useMemo(() => serializePagesQuery(query), [query]);
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [pageOptions, setPageOptions] = useState<CmsPage[]>([]);
  const [templates, setTemplates] = useState<SourceTemplateOption[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(emptyPagination);
  const [searchDraft, setSearchDraft] = useState(query.search);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const publicSiteUrl = configuredPublicSiteUrl(usePublishedSiteUrl());
  const [defaultLanguage, setDefaultLanguage] = useState<"ar" | "en">("ar");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isBulkWorking, setIsBulkWorking] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const { onDelete, dialog } = usePageDeletion(canDelete && !isBulkWorking, (id) => {
    setSelectedIds(new Set());
    setPages((rows) => rows.filter((item) => item.id !== id));
    setPageOptions((rows) => rows.filter((item) => item.id !== id));
    setRefreshToken((value) => value + 1);
  });

  const updateQuery = useCallback(
    (patch: Partial<PagesQueryState>, targetPath = pathname) => {
      const location = new URL(window.location.href);
      if (location.pathname !== pathname) return;
      const current = parsePagesQuery(location.searchParams, initialStatus, scope);
      const href = `${targetPath}?${serializePagesQuery({ ...current, ...patch })}`;
      if (targetPath === pathname) {
        // Same-page filters update the URL synchronously so consecutive choices compose.
        window.history.replaceState(null, "", href);
      } else {
        router.replace(href, { scroll: false });
      }
    },
    [initialStatus, pathname, router, scope]
  );

  const filterByTaxonomy = useCallback(
    (filters: EditorialTaxonomyFilters) => {
      updateQuery({ ...filters, search: searchDraft.trim(), page: 1 });
    },
    [searchDraft, updateQuery]
  );

  useEffect(() => setSearchDraft(query.search), [query.search]);

  useEffect(() => setSelectedIds(new Set()), [queryString]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api.pageOptions(),
      canListTemplates ? api.pageBuilder.listTemplates("?page=1&pageSize=100") : null,
      canReadSettings ? api.siteSettings().catch(() => null) : null
    ])
      .then(([nextPageOptions, nextTemplates, siteSettings]) => {
        if (!active) return;
        setPageOptions(nextPageOptions);
        if (scope === "general") setTemplates(nextTemplates?.items ?? []);
        if (siteSettings?.defaultLanguage) {
          setDefaultLanguage(siteSettings.defaultLanguage.toLowerCase() as "ar" | "en");
        }
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, i18n, "pages.errors.loadFilters"));
      });
    return () => {
      active = false;
    };
  }, [api, canListTemplates, canReadSettings, i18n, scope]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    void api
      .pages(`?scope=${scope}&${queryString}`)
      .then((response) => {
        if (!active) return;
        setPages(response.items);
        if (scope !== "general") setTemplates(response.sourceTemplates ?? []);
        setPagination(response.pagination);
        if (response.pagination.page !== query.page) {
          updateQuery({ page: response.pagination.page });
        }
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, i18n, "pages.errors.load"));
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
  }, [api, i18n, query.page, queryString, refreshToken, scope, updateQuery]);

  useEffect(() => {
    if (searchDraft.trim() === query.search) return;
    const timeout = window.setTimeout(() => {
      updateQuery({ search: searchDraft.trim(), page: 1 });
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [query.search, searchDraft, updateQuery]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateQuery({ search: searchDraft.trim(), page: 1 });
  }

  function updateStatus(status: PageStatus | "") {
    if (!status && initialStatus) {
      router.replace(`/pages?${serializePagesQuery({ ...query, status: "", page: 1 })}`, {
        scroll: false
      });
      return;
    }
    updateQuery({ status, page: 1 });
  }

  async function runRowAction(id: string, action: () => Promise<unknown>, refresh = true) {
    setBusyIds((current) => new Set(current).add(id));
    setError(null);
    try {
      await action();
      if (refresh) setRefreshToken((current) => current + 1);
    } catch (actionError) {
      setError(localizeAdminError(actionError, i18n, "pages.errors.update"));
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  async function bulkUpdate(status: "DRAFT" | "PUBLISHED") {
    if (!selectedIds.size) return;
    setIsBulkWorking(true);
    setError(null);
    try {
      await api.bulkPageStatus([...selectedIds], status);
      setSelectedIds(new Set());
      setRefreshToken((current) => current + 1);
    } catch (bulkError) {
      setError(localizeAdminError(bulkError, i18n, "pages.errors.bulkUpdate"));
    } finally {
      setIsBulkWorking(false);
    }
  }

  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading })) {
    return <AdminContentSkeleton variant="pages-list" />;
  }

  return (
    <div className="pages-manager">
      <PageHeading
        title={t(
          scope === "features"
            ? "shell.navigation.allFeatures"
            : scope === "blogs"
              ? "shell.navigation.allBlogs"
              : "pages.list.title"
        )}
        description={t(
          scope === "features"
            ? "content.features.description"
            : scope === "blogs"
              ? "content.blog.description"
              : "pages.list.description"
        )}
        actions={
          canCreate && (
            <LinkButton href={`${scopePaths[scope]}/new`}>
              <Plus aria-hidden="true" size={18} />
              {t(
                scope === "features"
                  ? "shell.navigation.addFeaturePage"
                  : scope === "blogs"
                    ? "shell.navigation.addBlogPost"
                    : "pages.actions.add"
              )}
            </LinkButton>
          )
        }
      />
      {error ? <ErrorState message={error} /> : null}
      <AdminFilterBar
        hasActiveFilters={Boolean(
          searchDraft ||
          query.status ||
          query.templateId ||
          query.parentId ||
          query.categoryId ||
          query.tagId ||
          initialStatus
        )}
        onClear={() => {
          setSearchDraft("");
          updateQuery(
            {
              status: "",
              templateId: "",
              parentId: "",
              categoryId: "",
              tagId: "",
              search: "",
              page: 1
            },
            initialStatus ? "/pages" : pathname
          );
        }}
        onSubmit={applySearch}
      >
        <AdminFilterSearch
          onChange={setSearchDraft}
          onClear={() => {
            setSearchDraft("");
            updateQuery({ search: "", page: 1 });
          }}
          placeholder={t("pages.filters.search")}
          value={searchDraft}
        />
        <Field className="filter-select-field" label={t("pages.filters.status")}>
          <FilterSelectInput
            onChange={(event) => updateStatus(event.target.value as PageStatus | "")}
            value={query.status}
          >
            <option value="">{t("pages.filters.allStatuses")}</option>
            <option value="DRAFT">{localizedPageStatus("DRAFT", i18n)}</option>
            <option value="PUBLISHED">{localizedPageStatus("PUBLISHED", i18n)}</option>
            <option value="ARCHIVED">{localizedPageStatus("ARCHIVED", i18n)}</option>
          </FilterSelectInput>
        </Field>
        <PageStructureFilters
          templateId={query.templateId}
          parentId={query.parentId}
          templates={templates}
          pageOptions={scope === "general" ? pageOptions : undefined}
          onChange={(filters) => updateQuery({ ...filters, search: searchDraft.trim(), page: 1 })}
        />
        {scope !== "general" && (
          <EditorialPageFilters
            key={scope}
            scope={scope}
            categoryId={query.categoryId}
            tagId={query.tagId}
            onChange={filterByTaxonomy}
          />
        )}
      </AdminFilterBar>
      <section className="panel pages-table-panel">
        <PagesTable
          onDelete={onDelete}
          busyIds={busyIds}
          canEdit={canCreate}
          canPublish={canPublish}
          canAddFeature={canAddFeature}
          canAddBlog={canAddBlog}
          defaultLanguage={defaultLanguage}
          isLoading={isLoading}
          onPageChange={(page) => updateQuery({ page })}
          onPageSizeChange={(nextPageSize) => {
            const validPageSize = pagesPageSizeOptions.includes(
              nextPageSize as PagesQueryState["pageSize"]
            )
              ? (nextPageSize as PagesQueryState["pageSize"])
              : 20;
            updateQuery({ pageSize: validPageSize, page: 1 });
          }}
          onPublish={(id) => runRowAction(id, () => api.publishPage(id))}
          onSelectionChange={setSelectedIds}
          onTaxonomyFilter={filterByTaxonomy}
          onUnpublish={(id) => runRowAction(id, () => api.unpublishPage(id))}
          pages={pages}
          pagination={pagination}
          publicSiteUrl={publicSiteUrl}
          routePages={pageOptions}
          scope={scope}
          selectedIds={selectedIds}
        />
      </section>
      {dialog}
      <BulkActionBar
        count={canPublish ? selectedIds.size : 0}
        onClear={() => setSelectedIds(new Set())}
      >
        <Button disabled={isBulkWorking} onClick={() => void bulkUpdate("PUBLISHED")} type="button">
          <Send aria-hidden size={17} />
          {t("common.actions.publish")}
        </Button>
        <Button
          disabled={isBulkWorking}
          onClick={() => void bulkUpdate("DRAFT")}
          type="button"
          variant="secondary"
        >
          <Undo2 aria-hidden size={17} />
          {t("pages.actions.unpublish")}
        </Button>
      </BulkActionBar>
    </div>
  );
}
