"use client";

import type { AdminRoleSummary } from "@taskedin/shared-types-validation";
import { useEffect, useState, type FormEvent } from "react";

import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import { Field, FilterSelectInput, TextInput } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../../i18n/domain-labels";
import type { StaffQueryState } from "../query";

const defaultFilters = {
  search: "",
  status: "",
  roleId: "",
  roleKind: "",
  lastLogin: "",
  createdFrom: "",
  createdTo: "",
  sortBy: "createdAt",
  sortDirection: "desc",
  page: 1
} as const;

export function StaffFilters({
  onChange,
  query,
  roleOptions
}: Readonly<{
  onChange: (query: StaffQueryState) => void;
  query: StaffQueryState;
  roleOptions: AdminRoleSummary[];
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const [search, setSearch] = useState(query.search);

  useEffect(() => setSearch(query.search), [query.search]);

  const change = (patch: Partial<StaffQueryState>) => onChange({ ...query, ...patch, page: 1 });
  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    change({ search: search.trim() });
  };
  const hasActiveFilters = Boolean(
    query.search ||
    query.status ||
    query.roleId ||
    query.roleKind ||
    query.lastLogin ||
    query.createdFrom ||
    query.createdTo ||
    query.sortBy !== "createdAt" ||
    query.sortDirection !== "desc"
  );

  return (
    <AdminFilterBar
      hasActiveFilters={hasActiveFilters}
      onClear={() => {
        setSearch("");
        onChange({ ...query, ...defaultFilters });
      }}
      onSubmit={applySearch}
    >
      <AdminFilterSearch
        onChange={setSearch}
        onClear={() => {
          setSearch("");
          change({ search: "" });
        }}
        placeholder={t("administration.staff.filters.search")}
        value={search}
      />
      <Field className="filter-select-field" label={t("administration.staff.filters.status")}>
        <FilterSelectInput
          onChange={(event) => change({ status: event.target.value as StaffQueryState["status"] })}
          value={query.status}
        >
          <option value="">{t("administration.staff.filters.allStatuses")}</option>
          {(["ACTIVE", "DISABLED", "ARCHIVED"] as const).map((status) => (
            <option key={status} value={status}>
              {formatAdminDomainLabel(`status.${status}`, i18n)}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("administration.staff.filters.role")}>
        <FilterSelectInput
          onChange={(event) => {
            const value = event.target.value;
            change(
              value === "SYSTEM" || value === "CUSTOM"
                ? { roleId: "", roleKind: value }
                : { roleId: value, roleKind: "" }
            );
          }}
          value={query.roleId || query.roleKind}
        >
          <option value="">{t("administration.staff.filters.allRoles")}</option>
          <option value="SYSTEM">{t("administration.staff.role.system")}</option>
          <option value="CUSTOM">{t("administration.staff.role.custom")}</option>
          {roleOptions.map((role) => (
            <option key={role.id} value={role.id}>
              {locale === "ar" ? role.nameAr : role.nameEn}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("administration.staff.filters.lastLogin")}>
        <FilterSelectInput
          onChange={(event) =>
            change({ lastLogin: event.target.value as StaffQueryState["lastLogin"] })
          }
          value={query.lastLogin}
        >
          <option value="">{t("administration.staff.filters.anyLogin")}</option>
          <option value="HAS_LOGIN">{t("administration.staff.filters.hasLogin")}</option>
          <option value="NEVER_LOGGED_IN">{t("administration.staff.never")}</option>
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("administration.staff.filters.createdFrom")}>
        <TextInput
          dir="ltr"
          onChange={(event) => change({ createdFrom: event.target.value })}
          type="date"
          value={query.createdFrom}
        />
      </Field>
      <Field className="filter-select-field" label={t("administration.staff.filters.createdTo")}>
        <TextInput
          dir="ltr"
          onChange={(event) => change({ createdTo: event.target.value })}
          type="date"
          value={query.createdTo}
        />
      </Field>
    </AdminFilterBar>
  );
}
