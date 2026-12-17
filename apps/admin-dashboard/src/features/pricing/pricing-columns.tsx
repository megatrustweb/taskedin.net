import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { comparisonCellSummary } from "../../components/admin/pricing-comparison-form";
import {
  TableDateTime,
  TableIconButton,
  TableIconLink
} from "../../components/data-table/admin-data-table";
import { MediaThumbnail } from "../../components/media/media-thumbnail";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import { Badge } from "../../components/ui";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { AdminTranslator } from "../../i18n/translator";
import { localizedName, type PricingTableRow } from "./pricing-table-state";
import { catalog, type PricingData, type PricingKind } from "./use-pricing-data";

export function pricingColumns(
  kind: PricingKind,
  data: PricingData | undefined,
  i18n: AdminTranslator,
  onDelete?: (item: PricingTableRow) => void
) {
  const { t, locale, number } = i18n;
  const columns: ColumnDef<PricingTableRow>[] = [
    {
      id: "name",
      header: t(
        kind === "plans"
          ? "pricing.plans.fields.name"
          : kind === "modules"
            ? "content.fieldGroups.name"
            : "pricing.comparison.table.feature"
      ),
      enableSorting: true,
      cell: ({ row }) => (
        <BilingualTableTitle locale={locale} ar={row.original.nameAr} en={row.original.nameEn} />
      )
    }
  ];
  if (kind === "plans") {
    columns.push(
      {
        id: "pricingType",
        header: t("pricing.mode.type"),
        enableSorting: true,
        cell: ({ row }) => {
          const plan = row.original.plan;
          return plan ? (
            <div className="stack">
              {t(`pricing.mode.${plan.pricingType}`)}
              {plan.isMostPopular ? (
                <Badge tone="orange">{t("pricing.plans.mostPopular")}</Badge>
              ) : null}
            </div>
          ) : null;
        }
      },
      {
        id: "status",
        header: t("pricing.plans.fields.status"),
        enableSorting: true,
        cell: ({ row }) => {
          const status = row.original.plan?.status;
          return status ? (
            <Badge tone={status === "PUBLISHED" ? "green" : "neutral"}>
              {formatAdminDomainLabel(`status.${status}`, i18n)}
            </Badge>
          ) : null;
        }
      },
      {
        id: "modules",
        header: t("pricing.plans.fields.modules"),
        enableSorting: true,
        cell: ({ row }) => number(row.original.plan?.modules?.length ?? 0)
      }
    );
  } else if (kind === "modules") {
    const media = new Map(data?.media.map((item) => [item.id, item]));
    columns.unshift({
      id: "image",
      header: t("pricing.modules.image"),
      cell: ({ row }) => {
        const id = row.original.module?.iconMediaId;
        const item = id && media.get(id);
        return item ? (
          <MediaThumbnail item={item} key={item.id} />
        ) : (
          t(id ? "pricing.modules.imageSelected" : "content.values.notProvided")
        );
      }
    });
    columns.push(
      {
        id: "tooltip",
        header: t("pricing.modules.fields.tooltip"),
        cell: ({ row }) => {
          const item = row.original.module;
          return item?.tooltipAr || item?.tooltipEn ? (
            <BilingualTableTitle
              locale={locale}
              ar={item.tooltipAr || ""}
              en={item.tooltipEn || ""}
            />
          ) : (
            t("content.values.notProvided")
          );
        }
      },
      {
        id: "usage",
        header: t("content.taxonomy.usage"),
        enableSorting: true,
        cell: ({ row }) => number(row.original.usage.length)
      }
    );
  } else {
    columns.push({
      id: "group",
      header: t("pricing.comparison.fields.groupLabel"),
      enableSorting: true,
      cell: ({ row }) => {
        const group = row.original.comparison?.group;
        return group ? (
          <BilingualTableTitle ar={group.labelAr} en={group.labelEn} locale={locale} />
        ) : (
          t("pricing.comparison.legacyGroup")
        );
      }
    });
    for (const plan of data?.plans ?? []) {
      columns.push({
        id: `plan-${plan.id}`,
        header: localizedName(plan, locale),
        cell: ({ row }) => comparisonCellSummary(row.original.comparison?.cells[plan.key], i18n)
      });
    }
  }
  columns.push(
    {
      id: "ordering",
      header: t("content.fields.ordering"),
      enableSorting: true,
      cell: ({ row }) => number(row.original.ordering)
    },
    {
      id: "updated",
      header: t("pages.table.column.updated"),
      enableSorting: true,
      cell: ({ row }) => (
        <TableDateTime createdAt={row.original.createdAt} updatedAt={row.original.updatedAt} />
      )
    }
  );
  if (onDelete) {
    columns.push({
      id: "actions",
      cell: ({ row }) => {
        const item = row.original;
        const name = localizedName(item, locale);
        return (
          <div className="admin-table-row-actions">
            <TableIconLink
              href={`${catalog[kind].href}/${encodeURIComponent(item.id)}`}
              icon={<Pencil aria-hidden size={17} />}
              label={t("content.taxonomy.editNamed", { name })}
            />
            {kind !== "plans" ? (
              <TableIconButton
                icon={<Trash2 aria-hidden size={17} />}
                label={t("content.taxonomy.deleteNamed", { name })}
                onClick={() => onDelete(item)}
                tone="danger"
              />
            ) : null}
          </div>
        );
      }
    });
  }
  return columns;
}
