"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Archive, Ban, Copy, Eye, Play, RefreshCcw, Trash2 } from "lucide-react";
import { useMemo, type ReactNode } from "react";

import { AdminDataTable, TableDateTime } from "../../components/data-table/admin-data-table";
import { TableRowActions } from "../../components/data-table/table-row-actions";
import type { TableActionItem } from "../../components/data-table/table-actions-menu";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import { Badge } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import {
  localizedNamedPopupAction,
  localizedPopupName,
  localizedPopupStatus
} from "./popup-localization";
import type { PopupCampaignSummary, PopupPaginationMeta } from "./types";

export type PopupActionKind =
  | "preview"
  | "edit"
  | "duplicate"
  | "activate"
  | "deactivate"
  | "reset"
  | "archive"
  | "delete";

export interface PopupActionDescriptor {
  kind: PopupActionKind;
  href?: string;
}

export function buildPopupActions(
  popup: PopupCampaignSummary,
  permissions: { canPublish: boolean; canWrite: boolean }
): PopupActionDescriptor[] {
  const actions: PopupActionDescriptor[] = [
    { kind: "preview", href: `/popups/${popup.id}/preview` }
  ];
  if (permissions.canWrite) {
    actions.push({ kind: "edit", href: `/popups/${popup.id}` }, { kind: "duplicate" });
  }
  if (popup.status !== "ACTIVE" && permissions.canPublish) actions.push({ kind: "activate" });
  if (!permissions.canWrite) return actions;
  if (popup.status === "ACTIVE") actions.push({ kind: "deactivate" });
  actions.push({ kind: "reset" });
  if (popup.status !== "ARCHIVED") actions.push({ kind: "archive" });
  if (popup.status === "ARCHIVED" || (popup.status === "DRAFT" && popup.activatedAt === null)) {
    actions.push({ kind: "delete" });
  }
  return actions;
}

const icons = {
  preview: <Eye aria-hidden size={17} />,
  duplicate: <Copy aria-hidden size={17} />,
  activate: <Play aria-hidden size={17} />,
  deactivate: <Ban aria-hidden size={17} />,
  reset: <RefreshCcw aria-hidden size={17} />,
  archive: <Archive aria-hidden size={17} />,
  delete: <Trash2 aria-hidden size={17} />
} satisfies Record<Exclude<PopupActionKind, "edit">, ReactNode>;

export function PopupsTable({
  busyIds,
  canPublish,
  canWrite,
  isLoading,
  onAction,
  onPageChange,
  onPageSizeChange,
  onSelectionChange,
  pagination,
  popups,
  selectedIds
}: Readonly<{
  busyIds: ReadonlySet<string>;
  canPublish: boolean;
  canWrite: boolean;
  isLoading: boolean;
  onAction: (
    action: Exclude<PopupActionKind, "preview" | "edit">,
    popup: PopupCampaignSummary
  ) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSelectionChange: (ids: Set<string>) => void;
  pagination: PopupPaginationMeta;
  popups: PopupCampaignSummary[];
  selectedIds: ReadonlySet<string>;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, plural, t } = i18n;
  const columns = useMemo<ColumnDef<PopupCampaignSummary, unknown>[]>(
    () => [
      {
        id: "popup",
        header: t("popups.table.column.popup"),
        cell: ({ row }) => (
          <BilingualTableTitle ar={row.original.nameAr} en={row.original.nameEn} locale={locale} />
        )
      },
      {
        id: "kind",
        header: t("popups.table.column.kind"),
        cell: ({ row }) =>
          t(row.original.kind === "OFFER" ? "popups.kind.offer" : "popups.kind.contactForm")
      },
      {
        id: "status",
        header: t("popups.table.column.status"),
        cell: ({ row }) => (
          <Badge tone={row.original.status === "ACTIVE" ? "green" : "orange"}>
            {localizedPopupStatus(row.original.status, i18n)}
          </Badge>
        )
      },
      {
        id: "targeting",
        header: t("popups.table.column.targeting"),
        cell: ({ row }) =>
          row.original.targetMode === "ALL_PAGES"
            ? t("popups.target.all")
            : plural("popups.target.selectedCount", row.original.targetPageCount)
      },
      {
        id: "delay",
        header: t("popups.table.column.delay"),
        cell: ({ row }) =>
          row.original.trigger?.type === "SCROLL"
            ? t("popups.trigger.summary", { percent: i18n.number(row.original.trigger.percent) })
            : plural("popups.table.seconds", row.original.delayMs / 1000)
      },
      {
        id: "updated",
        header: t("popups.table.column.updated"),
        cell: ({ row }) => (
          <TableDateTime createdAt={row.original.updatedAt} updatedAt={row.original.updatedAt} />
        )
      },
      {
        id: "actions",
        header: t("common.table.actions"),
        cell: ({ row }) => {
          const popup = row.original;
          const popupName = localizedPopupName(locale, popup, t("common.values.unavailable"));
          const actions = buildPopupActions(popup, { canPublish, canWrite });
          const edit = actions.find((action) => action.kind === "edit");
          const items: TableActionItem[] = actions
            .filter((action) => action.kind !== "edit")
            .map((action) => ({
              disabled: busyIds.has(popup.id),
              href: action.href,
              icon: icons[action.kind as Exclude<PopupActionKind, "edit">],
              label: localizedNamedPopupAction(
                action.kind as Exclude<PopupActionKind, "edit">,
                popupName,
                i18n
              ),
              newTab: action.kind === "preview",
              onSelect: action.href
                ? undefined
                : () =>
                    onAction(action.kind as Exclude<PopupActionKind, "preview" | "edit">, popup),
              tone: action.kind === "delete" ? ("danger" as const) : ("neutral" as const)
            }));
          return (
            <TableRowActions
              edit={
                edit?.href
                  ? { href: edit.href, label: t("popups.actions.editNamed", { name: popupName }) }
                  : undefined
              }
              items={items}
              moreLabel={t("popups.actions.moreNamed", { name: popupName })}
            />
          );
        }
      }
    ],
    [busyIds, canPublish, canWrite, i18n, locale, onAction, plural, t]
  );

  return (
    <AdminDataTable
      caption={t("popups.table.caption")}
      columns={columns}
      data={popups}
      emptyMessage={t("popups.table.empty")}
      getRowId={(popup) => popup.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onSelectionChange={onSelectionChange}
      pagination={pagination}
      selectedIds={selectedIds}
    />
  );
}
