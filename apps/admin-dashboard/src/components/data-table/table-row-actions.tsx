"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton, TableIconLink } from "./admin-data-table";
import { TableActionsMenu, type TableActionItem } from "./table-actions-menu";

export interface TableEditAction {
  href?: string;
  label?: string;
  onSelect?: () => void;
}

export type TableViewAction = TableEditAction;

export function TableRowActions({
  edit,
  remove,
  hideEmptyMenu = false,
  items,
  moreLabel,
  triggerId,
  view
}: Readonly<{
  edit?: TableEditAction;
  remove?: { label: string; onSelect: () => void };
  hideEmptyMenu?: boolean;
  items: TableActionItem[];
  moreLabel?: string;
  triggerId?: string;
  view?: TableViewAction;
}>) {
  const { t } = useOptionalAdminI18n();

  return (
    <div className="admin-table-row-actions">
      {view?.href ? (
        <TableIconLink
          href={view.href}
          icon={<Eye aria-hidden size={17} />}
          label={view.label ?? t("common.actions.view")}
        />
      ) : view?.onSelect ? (
        <TableIconButton
          icon={<Eye aria-hidden size={17} />}
          label={view.label ?? t("common.actions.view")}
          onClick={view.onSelect}
        />
      ) : null}
      {edit?.href ? (
        <TableIconLink
          href={edit.href}
          icon={<Pencil aria-hidden size={17} />}
          label={edit.label ?? t("common.actions.edit")}
        />
      ) : edit?.onSelect ? (
        <TableIconButton
          icon={<Pencil aria-hidden size={17} />}
          label={edit.label ?? t("common.actions.edit")}
          onClick={edit.onSelect}
        />
      ) : null}
      {remove ? (
        <TableIconButton
          tone="danger"
          icon={<Trash2 aria-hidden size={17} />}
          label={remove.label}
          onClick={remove.onSelect}
        />
      ) : null}
      {!hideEmptyMenu || items.length ? (
        <TableActionsMenu
          triggerId={triggerId}
          items={items}
          label={moreLabel ?? t("common.actions.more")}
        />
      ) : null}
    </div>
  );
}
