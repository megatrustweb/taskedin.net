"use client";

import { permissionModules } from "@taskedin/shared-types-validation";
import { useEffect, useState, type FormEvent } from "react";

import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import { Field, FilterSelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { RolesQueryState } from "./query";

const moduleKeys = permissionModules.map(({ key }) => key);

export function RoleFilters({
  query,
  onChange
}: Readonly<{
  query: RolesQueryState;
  onChange: (query: RolesQueryState) => void;
}>) {
  const { t } = useAdminI18n();
  const [search, setSearch] = useState(query.search);
  useEffect(() => setSearch(query.search), [query.search]);
  const change = (patch: Partial<RolesQueryState>) => onChange({ ...query, ...patch, page: 1 });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    change({ search: search.trim() });
  };
  const active = Boolean(query.search || query.kind || query.assignment || query.module);
  return (
    <AdminFilterBar
      hasActiveFilters={active}
      onClear={() => {
        setSearch("");
        onChange({ ...query, search: "", kind: "", assignment: "", module: "", page: 1 });
      }}
      onSubmit={submit}
    >
      <AdminFilterSearch
        onChange={setSearch}
        onClear={() => {
          setSearch("");
          change({ search: "" });
        }}
        placeholder={t("administration.roles.filters.search")}
        value={search}
      />
      <Field className="filter-select-field" label={t("administration.roles.filters.kind")}>
        <FilterSelectInput
          value={query.kind}
          onChange={(event) => change({ kind: event.target.value as RolesQueryState["kind"] })}
        >
          <option value="">{t("administration.roles.filters.allKinds")}</option>
          <option value="SYSTEM">{t("administration.roles.kind.system")}</option>
          <option value="CUSTOM">{t("administration.roles.kind.custom")}</option>
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("administration.roles.filters.assignment")}>
        <FilterSelectInput
          value={query.assignment}
          onChange={(event) =>
            change({ assignment: event.target.value as RolesQueryState["assignment"] })
          }
        >
          <option value="">{t("administration.roles.filters.allAssignments")}</option>
          <option value="ASSIGNED">{t("administration.roles.filters.assigned")}</option>
          <option value="UNASSIGNED">{t("administration.roles.filters.unassigned")}</option>
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("administration.roles.filters.module")}>
        <FilterSelectInput
          value={query.module}
          onChange={(event) => change({ module: event.target.value as RolesQueryState["module"] })}
        >
          <option value="">{t("administration.roles.filters.allModules")}</option>
          {moduleKeys.map((key) => (
            <option key={key} value={key}>
              {t(`administration.roles.modules.${key}`)}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
    </AdminFilterBar>
  );
}
