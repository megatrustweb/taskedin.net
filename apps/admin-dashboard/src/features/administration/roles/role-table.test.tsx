import type { AdminRole } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { RoleTable } from "./role-table";

const role: AdminRole = {
  id: "11111111-1111-4111-8111-111111111111",
  key: "reviewer-ab12cd",
  nameAr: "مراجع المحتوى",
  nameEn: "Content Reviewer",
  description: null,
  isSystem: false,
  version: 2,
  permissionKeys: ["roles.read"],
  assignedStaffCount: 1,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z"
};

describe("Role table", () => {
  it.each([
    { canWrite: false, isSystem: false },
    { canWrite: true, isSystem: false },
    { canWrite: true, isSystem: true }
  ])("exposes direct role actions for %o", ({ canWrite, isSystem }) => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <RoleTable
          canWrite={canWrite}
          isLoading={false}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onView={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          roles={[{ ...role, isSystem }]}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="View role"');
    expect(markup.includes('aria-label="Edit role"')).toBe(canWrite);
    expect(markup.includes('aria-label="Delete role"')).toBe(canWrite && !isSystem);
    expect(markup).not.toContain('aria-haspopup="menu"');
  });
});
