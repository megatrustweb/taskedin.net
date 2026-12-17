import type { ColumnDef } from "@tanstack/react-table";
import { Eye, ListChecks } from "lucide-react";
import Link from "next/link";

import type { AdminTranslator } from "../../i18n/translator";
import type { FormSubmission } from "../../lib/types";
import { BidiIsolate } from "../bidi-isolate";
import { TableIconButton, TableIconLink } from "../data-table/admin-data-table";
import { BilingualTableTitle } from "../pages/bilingual-table-cells";
import { SyncBadges, WorkflowBadge } from "./request-inbox-status";

const detailPath = (id: string) => `/forms/requests/${encodeURIComponent(id)}`;

export function requestInboxColumns(
  i18n: AdminTranslator,
  onChangeStatus?: (item: FormSubmission) => void
): ColumnDef<FormSubmission, unknown>[] {
  const { locale, t, date } = i18n;
  return [
    {
      id: "fullName",
      header: t("forms.requests.table.contact"),
      enableSorting: true,
      cell: ({ row: { original: item } }) => (
        <Link className="pages-table-title" href={detailPath(item.id)} prefetch={false}>
          <strong>
            <BidiIsolate kind="authored">{item.fullName}</BidiIsolate>
          </strong>
          <span>
            <BidiIsolate kind="technical">{item.email}</BidiIsolate>
          </span>
          <span>
            {item.phone ? (
              <BidiIsolate kind="technical">{item.phone}</BidiIsolate>
            ) : (
              t("forms.requests.values.phoneUnavailable")
            )}
          </span>
        </Link>
      )
    },
    {
      id: "companyName",
      header: t("forms.requests.table.companyLocation"),
      enableSorting: true,
      cell: ({ row: { original: item } }) => (
        <div className="pages-table-title">
          <strong>
            <BidiIsolate kind="authored">
              {item.companyName || t("forms.requests.values.companyUnavailable")}
            </BidiIsolate>
          </strong>
          <span>
            <BidiIsolate kind="authored">
              {[item.country, item.city].filter(Boolean).join(" / ") ||
                t("forms.requests.values.locationUnavailable")}
            </BidiIsolate>
          </span>
        </div>
      )
    },
    {
      id: "requestType",
      header: t("forms.requestDetail.fields.type"),
      enableSorting: true,
      cell: ({
        row: {
          original: { requestType, id }
        }
      }) => (
        <Link href={detailPath(id)} prefetch={false} className="pages-table-title">
          {requestType ? (
            <BilingualTableTitle
              locale={locale}
              en={requestType.labelEn}
              ar={requestType.labelAr}
            />
          ) : (
            <strong>{t("forms.requests.values.typeUnavailable")}</strong>
          )}
          <span>
            <BidiIsolate kind="technical">{id}</BidiIsolate>
          </span>
        </Link>
      )
    },
    {
      id: "status",
      header: t("forms.requests.table.status"),
      enableSorting: true,
      cell: ({ row }) => <WorkflowBadge status={row.original.status} />
    },
    {
      id: "odooSyncStatus",
      header: t("forms.requests.table.odoo"),
      enableSorting: true,
      cell: ({ row }) => <SyncBadges item={row.original} />
    },
    {
      id: "createdAt",
      header: t("forms.requests.table.created"),
      enableSorting: true,
      cell: ({
        row: {
          original: { createdAt }
        }
      }) => (
        <time className="pages-table-title" dateTime={createdAt}>
          <strong>{date(createdAt, { dateStyle: "medium" })}</strong>
          <span>{date(createdAt, { timeStyle: "short" })}</span>
        </time>
      )
    },
    {
      id: "actions",
      cell: ({ row: { original: item } }) => (
        <div className="admin-table-row-actions">
          <TableIconLink
            label={t("common.actions.view") + " " + item.fullName}
            href={detailPath(item.id)}
            icon={<Eye size={17} aria-hidden />}
          />
          {onChangeStatus && (
            <TableIconButton
              label={t("forms.inbox.changeStatus") + " " + item.fullName}
              onClick={() => onChangeStatus(item)}
              icon={<ListChecks size={17} aria-hidden />}
            />
          )}
        </div>
      )
    }
  ];
}
