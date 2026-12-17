"use client";

import { RefreshCcw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import {
  AdminContentSkeleton,
  shouldShowInitialAdminListSkeleton
} from "../../components/shell/admin-content-skeleton";
import { Button, ErrorState, Field, FilterSelectInput, PageHeading } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { PaginationMeta } from "../../lib/types";
import {
  parsePopupLeadsQuery,
  serializePopupLeadsQuery,
  type PopupLeadsQueryState
} from "./popup-leads-query";
import { PopupLeadsTable } from "./popup-leads-table";
import type { PopupLeadCampaignOption, PopupLeadRecord } from "./types";

const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false
};

export function PopupLeadsPage() {
  const { api, staff } = useAuth();
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const query = useMemo(
    () => parsePopupLeadsQuery(new URLSearchParams(queryString)),
    [queryString]
  );
  const [searchDraft, setSearchDraft] = useState("");
  const [committedSearch, setCommittedSearch] = useState("");
  const [leads, setLeads] = useState<PopupLeadRecord[]>([]);
  const [campaignOptions, setCampaignOptions] = useState<PopupLeadCampaignOption[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const canRead = hasPermission(staff, "popup_leads.read");

  const navigate = useCallback(
    (next: PopupLeadsQueryState) => {
      router.replace(`/popups/leads?${serializePopupLeadsQuery(next)}`, { scroll: false });
    },
    [router]
  );

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.popupLeads
      .search({
        ...(committedSearch ? { q: committedSearch } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.popupCampaignId ? { popupCampaignId: query.popupCampaignId } : {}),
        page: query.page,
        pageSize: query.pageSize,
        sort: query.sort,
        direction: query.direction
      })
      .then((response) => {
        if (!active) return;
        setLeads(response.items);
        setPagination(response.pagination);
        setCampaignOptions(response.campaignOptions);
        if (response.pagination.page !== query.page) {
          navigate({ ...query, page: response.pagination.page });
        }
      })
      .catch(() => {
        if (active) setError(t("popupLeads.errors.loadList"));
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
  }, [api, canRead, committedSearch, navigate, query, refresh, t]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCommittedSearch(searchDraft.trim());
    if (query.page === 1) setRefresh((value) => value + 1);
    else navigate({ ...query, page: 1 });
  }

  function clearSearch() {
    setSearchDraft("");
    setCommittedSearch("");
    if (query.page === 1) setRefresh((value) => value + 1);
    else navigate({ ...query, page: 1 });
  }

  if (!canRead) return <ErrorState message={t("popupLeads.errors.forbidden")} />;
  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading })) {
    return <AdminContentSkeleton variant="pages-list" />;
  }

  return (
    <div className="pages-manager">
      <PageHeading
        actions={
          <Button
            onClick={() => setRefresh((value) => value + 1)}
            type="button"
            variant="secondary"
          >
            <RefreshCcw aria-hidden size={17} /> {t("popupLeads.actions.refresh")}
          </Button>
        }
        description={t("popupLeads.list.description")}
        title={t("popupLeads.list.title")}
      />
      {error ? <ErrorState message={error} /> : null}
      <AdminFilterBar
        hasActiveFilters={Boolean(
          committedSearch ||
          query.status ||
          query.popupCampaignId ||
          query.sort !== "createdAt" ||
          query.direction !== "desc"
        )}
        onClear={() => {
          setSearchDraft("");
          setCommittedSearch("");
          navigate({
            ...query,
            status: "",
            popupCampaignId: "",
            sort: "createdAt",
            direction: "desc",
            page: 1
          });
        }}
        onSubmit={applySearch}
      >
        <AdminFilterSearch
          onChange={setSearchDraft}
          onClear={clearSearch}
          placeholder={t("popupLeads.filters.search")}
          value={searchDraft}
        />
        <Field
          className="filter-select-field"
          htmlFor="popup-leads-status"
          label={t("popupLeads.filters.status")}
        >
          <FilterSelectInput
            id="popup-leads-status"
            onChange={(event) =>
              navigate({
                ...query,
                status: event.target.value as PopupLeadsQueryState["status"],
                page: 1
              })
            }
            value={query.status}
          >
            <option value="">{t("popupLeads.filters.allStatuses")}</option>
            {(["NEW", "IN_PROGRESS", "RESOLVED"] as const).map((status) => (
              <option key={status} value={status}>
                {formatAdminDomainLabel(`status.${status}` as AdminDomainLabel, i18n)}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field
          className="filter-select-field"
          htmlFor="popup-leads-campaign"
          label={t("popupLeads.filters.campaign")}
        >
          <FilterSelectInput
            id="popup-leads-campaign"
            onChange={(event) =>
              navigate({ ...query, popupCampaignId: event.target.value, page: 1 })
            }
            value={query.popupCampaignId}
          >
            <option value="">{t("popupLeads.filters.allCampaigns")}</option>
            {campaignOptions.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {locale === "ar"
                  ? `${campaign.nameAr} / ${campaign.nameEn}`
                  : `${campaign.nameEn} / ${campaign.nameAr}`}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
        <Field
          className="filter-select-field"
          htmlFor="popup-leads-sort"
          label={t("popupLeads.filters.sort")}
        >
          <FilterSelectInput
            id="popup-leads-sort"
            onChange={(event) =>
              navigate({
                ...query,
                sort: event.target.value as PopupLeadsQueryState["sort"],
                page: 1
              })
            }
            value={query.sort}
          >
            <option value="createdAt">{t("popupLeads.filters.sortCreated")}</option>
            <option value="updatedAt">{t("popupLeads.filters.sortUpdated")}</option>
          </FilterSelectInput>
        </Field>
        <Field
          className="filter-select-field"
          htmlFor="popup-leads-direction"
          label={t("popupLeads.filters.direction")}
        >
          <FilterSelectInput
            id="popup-leads-direction"
            onChange={(event) =>
              navigate({
                ...query,
                direction: event.target.value as PopupLeadsQueryState["direction"],
                page: 1
              })
            }
            value={query.direction}
          >
            <option value="desc">{t("popups.direction.descending")}</option>
            <option value="asc">{t("popups.direction.ascending")}</option>
          </FilterSelectInput>
        </Field>
      </AdminFilterBar>
      <section className="panel pages-table-panel">
        <PopupLeadsTable
          isLoading={isLoading}
          leads={leads}
          onPageChange={(page) => navigate({ ...query, page })}
          onPageSizeChange={(pageSize) =>
            navigate({ ...query, pageSize: pageSize as PopupLeadsQueryState["pageSize"], page: 1 })
          }
          pagination={pagination}
        />
      </section>
    </div>
  );
}
