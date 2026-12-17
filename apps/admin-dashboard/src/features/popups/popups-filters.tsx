"use client";

import type { FormEvent } from "react";

import { AdminFilterBar, AdminFilterSearch } from "../../components/admin-filter-bar";
import { Field, FilterSelectInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizedPopupStatus, localizedPopupTarget } from "./popup-localization";
import type { PopupsQueryState } from "./popups-query";

export function PopupsFilters({
  navigate,
  onSearchDraftChange,
  query,
  searchDraft
}: Readonly<{
  navigate: (next: PopupsQueryState) => void;
  onSearchDraftChange: (value: string) => void;
  query: PopupsQueryState;
  searchDraft: string;
}>) {
  const i18n = useOptionalAdminI18n();
  const { t } = i18n;
  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigate({ ...query, q: searchDraft.trim(), page: 1 });
  };

  return (
    <AdminFilterBar
      hasActiveFilters={Boolean(
        query.q ||
        query.status ||
        query.targetMode ||
        query.sort !== "updatedAt" ||
        query.direction !== "desc"
      )}
      onClear={() => {
        onSearchDraftChange("");
        navigate({
          ...query,
          q: "",
          status: "",
          targetMode: "",
          sort: "updatedAt",
          direction: "desc",
          page: 1
        });
      }}
      onSubmit={applySearch}
    >
      <AdminFilterSearch
        onChange={onSearchDraftChange}
        onClear={() => {
          onSearchDraftChange("");
          navigate({ ...query, q: "", page: 1 });
        }}
        placeholder={t("popups.filters.search")}
        value={searchDraft}
      />
      <Field className="filter-select-field" label={t("popups.filters.status")}>
        <FilterSelectInput
          onChange={(event) =>
            navigate({
              ...query,
              status: event.target.value as PopupsQueryState["status"],
              page: 1
            })
          }
          value={query.status}
        >
          <option value="">{t("popups.filters.allStatuses")}</option>
          <option value="DRAFT">{localizedPopupStatus("DRAFT", i18n)}</option>
          <option value="ACTIVE">{localizedPopupStatus("ACTIVE", i18n)}</option>
          <option value="ARCHIVED">{localizedPopupStatus("ARCHIVED", i18n)}</option>
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("popups.filters.targeting")}>
        <FilterSelectInput
          onChange={(event) =>
            navigate({
              ...query,
              targetMode: event.target.value as PopupsQueryState["targetMode"],
              page: 1
            })
          }
          value={query.targetMode}
        >
          <option value="">{t("popups.filters.allTargets")}</option>
          <option value="ALL_PAGES">{localizedPopupTarget("ALL_PAGES", i18n)}</option>
          <option value="SELECTED_PAGES">{localizedPopupTarget("SELECTED_PAGES", i18n)}</option>
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("popups.filters.sort")}>
        <FilterSelectInput
          onChange={(event) =>
            navigate({ ...query, sort: event.target.value as PopupsQueryState["sort"], page: 1 })
          }
          value={query.sort}
        >
          <option value="updatedAt">{t("popups.sort.updated")}</option>
          <option value="nameEn">{t("popups.sort.name")}</option>
          <option value="status">{t("popups.sort.status")}</option>
          <option value="targetMode">{t("popups.sort.targeting")}</option>
          <option value="delayMs">{t("popups.sort.delay")}</option>
          <option value="priority">{t("popups.sort.priority")}</option>
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("popups.filters.direction")}>
        <FilterSelectInput
          onChange={(event) =>
            navigate({
              ...query,
              direction: event.target.value as PopupsQueryState["direction"],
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
  );
}
