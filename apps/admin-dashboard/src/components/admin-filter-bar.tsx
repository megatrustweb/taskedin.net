"use client";

import { FunnelX, Search, X } from "lucide-react";
import type { FormEvent, ReactNode } from "react";

import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { TableIconButton } from "./data-table/admin-data-table";
import { TextInput } from "./ui";

export function AdminFilterBar({
  children,
  trailingActions,
  hasActiveFilters,
  onClear,
  onSubmit
}: Readonly<{
  children: ReactNode;
  trailingActions?: ReactNode;
  hasActiveFilters: boolean;
  onClear: () => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  const { t } = useOptionalAdminI18n();

  return (
    <section aria-label={t("common.filters.label")} className="panel admin-filter-bar">
      <form className="admin-filter-bar__form" onSubmit={onSubmit}>
        {children}
        {hasActiveFilters || trailingActions ? (
          <div className="admin-filter-bar__actions">
            {hasActiveFilters ? (
              <div className="admin-filter-bar__clear" data-testid="filter-action-clear">
                <TableIconButton
                  icon={<FunnelX aria-hidden size={19} />}
                  label={t("common.actions.clearFilters")}
                  onClick={onClear}
                />
              </div>
            ) : null}
            {trailingActions ? (
              <div className="admin-filter-bar__trailing" data-testid="filter-action-view">
                {trailingActions}
              </div>
            ) : null}
          </div>
        ) : null}
        <button className="sr-only" type="submit">
          {t("common.actions.applySearch")}
        </button>
      </form>
    </section>
  );
}

export function AdminFilterSearch({
  label,
  onChange,
  onClear,
  placeholder,
  value
}: Readonly<{
  label?: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder: string;
  value: string;
}>) {
  const { t } = useOptionalAdminI18n();
  const accessibleLabel = label ?? t("common.actions.search");

  return (
    <label className="field admin-filter-search">
      <span className="sr-only">{accessibleLabel}</span>
      <div className="pages-search-control">
        <Search aria-hidden className="pages-search-icon" size={18} />
        <TextInput
          aria-label={accessibleLabel}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          role="searchbox"
          type="text"
          value={value}
        />
        {value ? (
          <button
            aria-label={t("common.actions.clearSearch")}
            className="pages-search-clear"
            onClick={onClear}
            type="button"
          >
            <X aria-hidden size={16} />
          </button>
        ) : null}
      </div>
    </label>
  );
}
