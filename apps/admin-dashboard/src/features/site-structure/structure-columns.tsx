"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp } from "lucide-react";
import { BidiIsolate } from "../../components/bidi-isolate";
import { TableDateTime } from "../../components/data-table/admin-data-table";
import { TableRowActions } from "../../components/data-table/table-row-actions";
import { Badge } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { NavigationItem, FooterSection } from "../../lib/types";
import type { StructureKind } from "./structure-shared";
import { moveSiblingOrder } from "./structure-state";
import styles from "./structure.module.css";

export type StructureRow = {
  id: string;
  name: string;
  secondary: string;
  depth: number;
  value: NavigationItem | FooterSection;
};

export function useStructureColumns({
  kind,
  editorLanguage,
  items,
  canWrite,
  busy,
  activeFilters,
  destinationName,
  onMove: move
}: Readonly<{
  kind: StructureKind;
  editorLanguage?: "ar" | "en";
  items: (NavigationItem | FooterSection)[];
  canWrite: boolean;
  busy: boolean;
  activeFilters: boolean;
  destinationName: (item: NavigationItem) => string;
  onMove: (row: StructureRow, direction: -1 | 1) => Promise<void>;
}>) {
  const { locale, t, number } = useAdminI18n();
  const base = `/site/${kind}`;
  const columns: ColumnDef<StructureRow, unknown>[] = [
    {
      id: "name",
      header: t("structure.name"),
      cell: ({ row }) => (
        <div
          className={styles.identity}
          style={{ paddingInlineStart: `${row.original.depth * 16}px` }}
        >
          <strong>
            <BidiIsolate kind="authored">{row.original.name}</BidiIsolate>
          </strong>
          <span lang={locale === "ar" ? "en" : "ar"}>
            <BidiIsolate kind="authored">{row.original.secondary}</BidiIsolate>
          </span>
        </div>
      )
    },
    ...(kind === "navigation"
      ? [
          {
            id: "destination",
            header: t("structure.destination"),
            cell: ({ row }: { row: { original: StructureRow } }) => (
              <BidiIsolate kind="authored">
                {destinationName(row.original.value as NavigationItem)}
              </BidiIsolate>
            )
          }
        ]
      : []),
    {
      id: "status",
      header: t("structure.visibility"),
      cell: ({ row }) => (
        <div className={styles.badges}>
          {(["ar", "en"] as const).map((language) => {
            const visible = row.original.value[language === "ar" ? "visibleInAr" : "visibleInEn"];
            return (
              <Badge key={language} tone={visible ? "green" : "neutral"}>
                {language.toUpperCase()} · {t(visible ? "structure.visible" : "structure.hidden")}
              </Badge>
            );
          })}
        </div>
      )
    },
    {
      id: "order",
      header: t("structure.order"),
      cell: ({ row }) => number(row.original.value.ordering + 1)
    },
    {
      id: "updated",
      header: t("pageBuilder.table.updated"),
      cell: ({ row }) => (
        <TableDateTime
          createdAt={row.original.value.createdAt ?? ""}
          updatedAt={row.original.value.updatedAt ?? ""}
        />
      )
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{t("structure.actions")}</span>,
      cell: ({ row }) => {
        const target = row.original;
        const href = `${base}/${target.id}${editorLanguage ? `?language=${editorLanguage}` : ""}`;
        return (
          <TableRowActions
            moreLabel={t("structure.moreActions", { name: target.name })}
            hideEmptyMenu
            edit={
              canWrite
                ? { href, label: t("structure.editNamed", { name: target.name }) }
                : undefined
            }
            view={
              !canWrite
                ? { href, label: t("structure.viewNamed", { name: target.name }) }
                : undefined
            }
            items={
              canWrite
                ? ([-1, 1] as const).map((direction) => ({
                    icon:
                      direction === -1 ? (
                        <ArrowUp aria-hidden size={17} />
                      ) : (
                        <ArrowDown aria-hidden size={17} />
                      ),
                    label: t(direction === -1 ? "structure.moveUp" : "structure.moveDown", {
                      name: target.name
                    }),
                    disabled:
                      busy || activeFilters || !moveSiblingOrder(items, target.id, direction),
                    onSelect: () => void move(target, direction)
                  }))
                : []
            }
          />
        );
      }
    }
  ];

  return columns;
}
