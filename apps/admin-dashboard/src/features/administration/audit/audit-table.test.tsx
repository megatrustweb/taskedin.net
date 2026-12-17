import type { AdminAuditSummary } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AuditTable } from "./audit-table";

const event: AdminAuditSummary = {
  id: "33333333-3333-4333-8333-333333333333",
  action: "popup.update",
  entityType: "PopupCampaign",
  entityId: "11111111-1111-4111-8111-111111111111",
  actor: { id: "44444444-4444-4444-8444-444444444444", displayName: "Admin User" },
  createdAt: "2026-10-01T00:00:00.000Z"
};

describe("Audit table", () => {
  it("renders known action and entity values in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AuditTable
          events={[event]}
          isLoading={false}
          onOpen={vi.fn()}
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
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("تحديث");
    expect(markup).toContain("حملة النافذة المنبثقة");
    expect(markup).not.toContain(">popup.update<");
  });
});
