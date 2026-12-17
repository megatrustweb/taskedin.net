import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { StaffTable } from "./staff-table";

const staff = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "editor@example.test",
  displayName: "Content Editor",
  status: "ACTIVE" as const,
  role: {
    id: "11111111-1111-4111-8111-111111111111",
    key: "content_editor",
    nameAr: "محرر المحتوى",
    nameEn: "Content Editor",
    isSystem: true
  },
  version: 3,
  lastLoginAt: null,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z"
};

describe("StaffTable", () => {
  it("renders the single assigned role, safe state, and bounded page sizes", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <StaffTable
          canWrite
          currentStaffId="another-user"
          isLoading={false}
          onEdit={vi.fn()}
          onLifecycle={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          staff={[staff]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("editor@example.test");
    expect(markup).toContain("Content Editor");
    expect(markup).toContain("Never logged in");
    expect(markup).toContain('<option value="100">100</option>');
    expect(markup).not.toContain('<option value="200">200</option>');
  });

  it("localizes role and status presentation in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <StaffTable
          canWrite={false}
          currentStaffId={staff.id}
          isLoading={false}
          onEdit={vi.fn()}
          onLifecycle={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          staff={[staff]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("محرر المحتوى");
    expect(markup).toContain("نشط");
  });
});
