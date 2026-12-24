"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { PopupDelivery } from "./popup-delivery";
import Link from "next/link";
import { useMemo } from "react";

import { BidiUrl } from "../../components/bidi-isolate";
import {
  AdminDataTable,
  TableDateTime,
  TableIconLink
} from "../../components/data-table/admin-data-table";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import { Badge } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import styles from "./popup-leads.module.css";
import type { PopupLeadRecord } from "./types";
import type { PaginationMeta } from "../../lib/types";

function statusTone(status: PopupLeadRecord["status"]): "green" | "orange" | "neutral" {
  if (status === "RESOLVED") return "green";
  if (status === "IN_PROGRESS") return "orange";
  return "neutral";
}

export function PopupLeadsTable({
  isLoading,
  leads,
  onPageChange,
  onPageSizeChange,
  pagination
}: Readonly<{
  isLoading: boolean;
  leads: PopupLeadRecord[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pagination: PaginationMeta;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const columns = useMemo<ColumnDef<PopupLeadRecord, unknown>[]>(
    () => [
      {
        id: "lead",
        header: t("popupLeads.table.lead"),
        cell: ({ row }) => (
          <div className={styles.stack}>
            <strong>{`${row.original.firstName} ${row.original.lastName}`}</strong>
            <span>{row.original.role}</span>
            <span>{row.original.companyName}</span>
          </div>
        )
      },
      {
        id: "contact",
        header: t("popupLeads.table.contact"),
        cell: ({ row }) => (
          <div className={styles.stack}>
            <a href={`mailto:${row.original.email}`}>{row.original.email}</a>
            <a href={`tel:${row.original.phone}`}>{row.original.phone}</a>
          </div>
        )
      },
      {
        id: "campaign",
        header: t("popupLeads.table.campaign"),
        cell: ({ row }) => {
          const identity = (
            <BilingualTableTitle
              ar={row.original.campaignNameAr}
              en={row.original.campaignNameEn}
              locale={locale}
            />
          );
          return row.original.popupCampaignId ? (
            <Link href={`/popups/${row.original.popupCampaignId}`}>{identity}</Link>
          ) : (
            identity
          );
        }
      },
      {
        id: "context",
        header: t("popupLeads.table.page"),
        cell: ({ row }) => (
          <div className={styles.stack}>
            {row.original.pageId ? (
              <Link href={`/pages/${row.original.pageId}`}>
                <BidiUrl>{row.original.pagePath}</BidiUrl>
              </Link>
            ) : (
              <BidiUrl>{row.original.pagePath}</BidiUrl>
            )}
            <span className={styles.locale}>{row.original.language.toUpperCase()}</span>
          </div>
        )
      },
      {
        id: "status",
        header: t("popupLeads.table.status"),
        cell: ({ row }) => (
          <div className={styles.stack}>
            <Badge tone={statusTone(row.original.status)}>
              {formatAdminDomainLabel(`status.${row.original.status}` as AdminDomainLabel, i18n)}
            </Badge>
            <PopupDelivery lead={row.original} />
          </div>
        )
      },
      {
        id: "updated",
        header: t("popupLeads.table.updated"),
        cell: ({ row }) => (
          <TableDateTime createdAt={row.original.createdAt} updatedAt={row.original.updatedAt} />
        )
      },
      {
        id: "actions",
        header: t("popupLeads.table.actions"),
        cell: ({ row }) => (
          <TableIconLink
            href={`/popups/leads/${row.original.id}`}
            icon={<Eye aria-hidden size={17} />}
            label={t("popupLeads.table.viewNamed", {
              name: `${row.original.firstName} ${row.original.lastName}`
            })}
          />
        )
      }
    ],
    [i18n, locale, t]
  );

  return (
    <AdminDataTable
      caption={t("popupLeads.table.caption")}
      columns={columns}
      data={leads}
      emptyMessage={t("popupLeads.table.empty")}
      getRowId={(lead) => lead.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      pagination={pagination}
    />
  );
}
