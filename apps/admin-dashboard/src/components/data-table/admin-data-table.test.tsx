import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import {
  AdminDataTable,
  AdminTablePagination,
  BulkActionBar,
  TableDateTime,
  getPaginationItems
} from "./admin-data-table";

type Row = { id: string; name: string; status: string; updated: string };

describe("AdminDataTable", () => {
  it("builds bounded page navigation around the active page", () => {
    expect(getPaginationItems(1, 10)).toEqual([1, 2, 3, 4, 5, "ellipsis-end", 10]);
    expect(getPaginationItems(6, 10)).toEqual([1, "ellipsis-start", 5, 6, 7, "ellipsis-end", 10]);
    expect(getPaginationItems(10, 10)).toEqual([1, "ellipsis-start", 6, 7, 8, 9, 10]);
  });

  it("renders semantic rows, selection, and the configured page size", () => {
    const columns: ColumnDef<Row, unknown>[] = [
      { id: "name", header: "Name", cell: ({ row }) => row.original.name },
      { id: "status", header: "Status", cell: ({ row }) => row.original.status },
      { id: "updated", header: "Updated", cell: ({ row }) => row.original.updated },
      { id: "actions", header: "Operations", cell: () => "Row actions" }
    ];
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        {createElement(AdminDataTable<Row>, {
          caption: "Example rows",
          columns,
          data: [
            {
              id: "row-1",
              name: "First row",
              status: "Published",
              updated: "19 Sep 2026"
            }
          ],
          emptyMessage: "No rows",
          getRowId: (row) => row.id,
          onPageChange: () => undefined,
          onPageSizeChange: () => undefined,
          onSelectionChange: () => undefined,
          pagination: {
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false
          },
          selectedIds: new Set(["row-1"])
        })}
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("Example rows");
    expect(markup).toContain("First row");
    expect(markup).toContain("20");
    expect(markup).toContain('data-selected="true"');
    expect(markup).toContain(">Actions<");
    expect(markup).not.toContain(">Operations<");
    expect(markup.match(/data-column="name" data-align="start"/g)).toHaveLength(2);
    expect(markup.match(/data-column="status" data-align="center"/g)).toHaveLength(2);
    expect(markup.match(/data-column="updated" data-align="center"/g)).toHaveLength(2);
    expect(markup.match(/data-column="actions" data-align="center"/g)).toHaveLength(2);
  });

  it("localizes table chrome and mirrors semantic pagination in Arabic", () => {
    const columns: ColumnDef<Row, unknown>[] = [
      { id: "name", header: "الاسم", cell: ({ row }) => row.original.name },
      { id: "actions", header: "Operations", cell: () => "إجراءات الصف" }
    ];
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        {createElement(AdminDataTable<Row>, {
          caption: "السجلات",
          columns,
          data: [{ id: "row-1", name: "السجل الأول", status: "", updated: "" }],
          emptyMessage: "لا توجد سجلات",
          getRowId: (row) => row.id,
          onPageChange: () => undefined,
          onPageSizeChange: () => undefined,
          onSelectionChange: () => undefined,
          pagination: {
            page: 2,
            pageSize: 20,
            totalItems: 44,
            totalPages: 3,
            hasNextPage: true,
            hasPreviousPage: true
          },
          selectedIds: new Set<string>()
        })}
      </AdminI18nTestProvider>
    );

    expect(markup).toContain(">الإجراءات<");
    expect(markup).toContain('aria-label="تحديد جميع الصفوف في هذه الصفحة"');
    expect(markup).toContain('aria-label="الصفحة الأولى"');
    expect(markup).toContain('aria-label="الصفحة السابقة"');
    expect(markup).toContain('aria-label="الصفحة التالية"');
    expect(markup).toContain('aria-label="الصفحة الأخيرة"');
    expect(markup).toContain('data-pagination-direction="rtl"');
    expect(markup).toContain("٢١–٤٠ من ٤٤");
    expect(markup).toContain("صفوف في الصفحة");
    expect(markup).toContain("lucide-chevron-last");
  });

  it("localizes selection plurals and table dates", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <BulkActionBar count={2} onClear={() => undefined}>
          <button type="button">إجراء</button>
        </BulkActionBar>
        <TableDateTime createdAt="2026-09-18T10:00:00.000Z" updatedAt="2026-09-19T11:30:00.000Z" />
        <AdminTablePagination
          onPageChange={() => undefined}
          onPageSizeChange={() => undefined}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 2,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false
          }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("تم تحديد عنصرين");
    expect(markup).toContain("مسح التحديد");
    expect(markup).toContain("تم الإنشاء:");
    expect(markup).toContain("آخر تحديث:");
    expect(markup).toMatch(/[٠-٩]/);
  });
});
