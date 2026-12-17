"use client";

import { ExternalLink, Eye, FilePlus2, Send, Trash2, Undo2 } from "lucide-react";
import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  protectedPagePreviewHref,
  publishedPageHref
} from "../../features/page-builder/preview-links";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { CmsPage, PaginationMeta } from "../../lib/types";
import { AdminDataTable, TableDateTime } from "../data-table/admin-data-table";
import { BilingualTableSlug, BilingualTableTitle } from "./bilingual-table-cells";
import { TableRowActions } from "../data-table/table-row-actions";
import { Badge } from "../ui";
import {
  pageEditorHref,
  pageListScope,
  scopePaths,
  type PageListScope
} from "../../features/page-builder/pages/editorial-paths";
import {
  localizedPageStatus,
  localizedPageValue,
  localizedTemplateName
} from "./page-localization";
import { editorialTaxonomyColumns } from "./editorial-taxonomy-columns";
import type { EditorialTaxonomyFilters } from "./pages-query";

export function PagesTable({
  busyIds,
  canPublish = true,
  canEdit = true,
  canAddBlog = true,
  canAddFeature = true,
  onDelete,
  defaultLanguage,
  isLoading,
  onPageChange,
  onPageSizeChange,
  onPublish,
  onSelectionChange,
  onTaxonomyFilter,
  onUnpublish,
  pages,
  pagination,
  publicSiteUrl,
  routePages = [],
  scope = "general",
  selectedIds
}: Readonly<{
  busyIds: ReadonlySet<string>;
  canPublish?: boolean;
  canEdit?: boolean;
  canAddBlog?: boolean;
  canAddFeature?: boolean;
  onDelete?: (page: CmsPage) => void;
  defaultLanguage: "ar" | "en";
  isLoading: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onPublish: (id: string) => Promise<void>;
  onUnpublish: (id: string) => Promise<void>;
  onSelectionChange: (ids: Set<string>) => void;
  onTaxonomyFilter?: (filters: EditorialTaxonomyFilters) => void;
  pages: CmsPage[];
  pagination: PaginationMeta;
  publicSiteUrl: string | null;
  routePages?: readonly CmsPage[];
  scope?: PageListScope;
  selectedIds: ReadonlySet<string>;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const columns = useMemo<ColumnDef<CmsPage, unknown>[]>(
    () => [
      {
        id: "page",
        header: t("pages.table.column.page"),
        cell: ({ row }) => (
          <BilingualTableTitle
            ar={row.original.titleAr || t("pages.table.missingArabicTitle")}
            en={row.original.titleEn || t("pages.table.missingEnglishTitle")}
            locale={locale}
          />
        )
      },
      {
        id: "slug",
        header: t("pages.table.column.slug"),
        cell: ({ row }) => (
          <BilingualTableSlug
            ar={row.original.slugAr || t("pages.table.missingArabicSlug")}
            en={row.original.slugEn || t("pages.table.missingEnglishSlug")}
            locale={locale}
            prefix="/"
          />
        )
      },
      ...(scope === "general"
        ? ([
            {
              id: "template",
              header: t("pages.table.column.template"),
              cell: ({ row }) => {
                const page = row.original;
                if (page.sourceTemplate) {
                  const templateName = localizedTemplateName(
                    locale,
                    page.sourceTemplate,
                    t("pages.form.template.unavailable")
                  );
                  return page.compositionMode === "CUSTOM"
                    ? t("pages.template.customBasedOn", { template: templateName })
                    : templateName;
                }
                return page.compositionMode === "CUSTOM"
                  ? formatAdminDomainLabel("composition.CUSTOM", i18n)
                  : t("pages.form.template.unavailable");
              }
            },
            {
              id: "parent",
              header: t("pages.table.column.parent"),
              cell: ({ row }) =>
                row.original.parent
                  ? localizedPageValue(
                      locale,
                      { ar: row.original.parent.titleAr, en: row.original.parent.titleEn },
                      t("common.values.unavailable")
                    )
                  : t("pages.table.root")
            }
          ] satisfies ColumnDef<CmsPage, unknown>[])
        : editorialTaxonomyColumns(scope, i18n, onTaxonomyFilter)),
      {
        id: "status",
        header: t("pages.table.column.status"),
        cell: ({ row }) => (
          <Badge tone={row.original.status === "PUBLISHED" ? "green" : "orange"}>
            {row.original.purpose === "BLOG_POST" &&
            row.original.status === "DRAFT" &&
            row.original.scheduledAt
              ? formatAdminDomainLabel("status.SCHEDULED", i18n)
              : localizedPageStatus(row.original.status, i18n)}
          </Badge>
        )
      },
      {
        id: "updated",
        header: t("pages.table.column.updated"),
        cell: ({ row }) => (
          <TableDateTime createdAt={row.original.createdAt} updatedAt={row.original.updatedAt} />
        )
      },
      {
        id: "actions",
        header: t("common.table.actions"),
        cell: ({ row }) => {
          const page = row.original;
          const isBusy = busyIds.has(page.id);
          const pageTitle = localizedPageValue(
            locale,
            { ar: page.titleAr, en: page.titleEn },
            t("common.values.unavailable")
          );
          const publicHref = publishedPageHref(page, publicSiteUrl, defaultLanguage, routePages);
          const collection =
            page.purpose === "FEATURES_INDEX"
              ? "features"
              : page.purpose === "BLOG_INDEX"
                ? "blogs"
                : undefined;
          return (
            <TableRowActions
              triggerId={"page-actions-" + page.id}
              edit={
                canEdit
                  ? {
                      href: pageEditorHref(page),
                      label: t("pages.actions.edit", { title: pageTitle })
                    }
                  : undefined
              }
              items={[
                {
                  href: protectedPagePreviewHref(page.id),
                  icon: <Eye aria-hidden size={17} />,
                  label: formatAdminDomainLabel("action.PREVIEW", i18n),
                  newTab: true
                },
                ...(publicHref
                  ? [
                      {
                        href: publicHref,
                        icon: <ExternalLink aria-hidden size={17} />,
                        label: formatAdminDomainLabel("action.OPEN", i18n),
                        newTab: true
                      }
                    ]
                  : []),
                ...(canPublish
                  ? [
                      page.status === "PUBLISHED"
                        ? {
                            disabled: isBusy,
                            icon: <Undo2 aria-hidden size={17} />,
                            label: formatAdminDomainLabel("action.UNPUBLISH", i18n),
                            onSelect: () => void onUnpublish(page.id)
                          }
                        : {
                            disabled: isBusy,
                            icon: <Send aria-hidden size={17} />,
                            label: t("common.actions.publish"),
                            onSelect: () => void onPublish(page.id)
                          }
                    ]
                  : []),
                ...(pageListScope(page.purpose) === "general" &&
                (collection === "features"
                  ? canAddFeature
                  : collection === "blogs"
                    ? canAddBlog
                    : canEdit)
                  ? [
                      {
                        href: collection
                          ? scopePaths[collection] + "/new"
                          : `/pages/new?parentId=${page.id}`,
                        icon: <FilePlus2 aria-hidden size={17} />,
                        label: t(
                          collection === "features"
                            ? "shell.navigation.addFeaturePage"
                            : collection === "blogs"
                              ? "shell.navigation.addBlogPost"
                              : "pages.actions.addChild"
                        )
                      }
                    ]
                  : []),
                ...(onDelete && (canPublish || (page.status !== "PUBLISHED" && !page.scheduledAt))
                  ? [
                      {
                        icon: <Trash2 aria-hidden size={17} />,
                        label: t("pageBuilder.actions.deleteNamed", { name: pageTitle }),
                        disabled: isBusy,
                        onSelect: () => onDelete(page),
                        tone: "danger" as const
                      }
                    ]
                  : [])
              ]}
              moreLabel={t("pages.actions.more", { title: pageTitle })}
            />
          );
        }
      }
    ],
    [
      busyIds,
      canPublish,
      canEdit,
      canAddBlog,
      canAddFeature,
      onDelete,
      defaultLanguage,
      i18n,
      locale,
      onPublish,
      onTaxonomyFilter,
      onUnpublish,
      publicSiteUrl,
      routePages,
      scope,
      t
    ]
  );

  return (
    <AdminDataTable
      caption={t("pages.table.caption")}
      columns={columns}
      data={pages}
      emptyMessage={t("pages.table.empty")}
      getRowId={(page) => page.id}
      isLoading={isLoading}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onSelectionChange={canPublish ? onSelectionChange : undefined}
      pagination={pagination}
      selectedIds={selectedIds}
    />
  );
}
