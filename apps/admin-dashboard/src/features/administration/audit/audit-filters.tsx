"use client";

import { auditEntityTypes } from "@taskedin/shared-types-validation";
import { useEffect, useState, type FormEvent } from "react";

import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import { Field, FilterSelectInput, TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { auditEntityLabel } from "./audit-labels";
import type { AuditQueryState } from "./query";

export function AuditFilters({
  query,
  onChange
}: Readonly<{
  query: AuditQueryState;
  onChange: (query: AuditQueryState) => void;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [action, setAction] = useState(query.action);
  useEffect(() => setAction(query.action), [query.action]);
  const change = (patch: Partial<AuditQueryState>) =>
    onChange({ ...query, ...patch, page: 1, detail: "" });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    change({ action: action.trim() });
  };
  const active = Boolean(
    query.actorId || query.action || query.entityType || query.entityId || query.from || query.to
  );
  return (
    <AdminFilterBar
      hasActiveFilters={active}
      onClear={() => {
        setAction("");
        onChange({
          ...query,
          actorId: "",
          action: "",
          entityType: "",
          entityId: "",
          from: "",
          to: "",
          page: 1,
          detail: ""
        });
      }}
      onSubmit={submit}
    >
      <AdminFilterSearch
        label={t("administration.audit.action")}
        onChange={setAction}
        onClear={() => {
          setAction("");
          change({ action: "" });
        }}
        placeholder={t("administration.audit.filters.action")}
        value={action}
      />
      <Field className="filter-select-field" label={t("administration.audit.entityType")}>
        <FilterSelectInput
          onChange={(event) => change({ entityType: event.target.value })}
          value={query.entityType}
        >
          <option value="">{t("administration.audit.filters.allEntities")}</option>
          {auditEntityTypes.map((type) => (
            <option key={type} value={type}>
              {auditEntityLabel(type, i18n).text}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("administration.audit.actorId")}>
        <TextInput
          dir="ltr"
          onChange={(event) => change({ actorId: event.target.value })}
          placeholder={t("administration.audit.filters.actorId")}
          value={query.actorId}
        />
      </Field>
      <Field className="filter-select-field" label={t("administration.audit.entityId")}>
        <TextInput
          dir="ltr"
          onChange={(event) => change({ entityId: event.target.value })}
          placeholder={t("administration.audit.filters.entityId")}
          value={query.entityId}
        />
      </Field>
      <Field className="filter-select-field" label={t("administration.audit.filters.from")}>
        <TextInput
          dir="ltr"
          onChange={(event) => change({ from: event.target.value })}
          type="date"
          value={query.from}
        />
      </Field>
      <Field className="filter-select-field" label={t("administration.audit.filters.to")}>
        <TextInput
          dir="ltr"
          onChange={(event) => change({ to: event.target.value })}
          type="date"
          value={query.to}
        />
      </Field>
    </AdminFilterBar>
  );
}
