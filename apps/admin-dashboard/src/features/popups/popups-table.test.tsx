import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { buildPopupActions, PopupsTable } from "./popups-table";
import type { PopupCampaignSummary } from "./types";

const popup: PopupCampaignSummary = {
  id: "popup-1",
  kind: "OFFER",
  nameAr: "حملة اليوم الوطني",
  nameEn: "National Day",
  status: "ACTIVE",
  targetMode: "SELECTED_PAGES",
  targetPageCount: 3,
  priority: 20,
  delayMs: 3000,
  publicRevision: 4,
  version: 7,
  activatedAt: "2026-09-20T00:00:00.000Z",
  updatedAt: "2026-09-28T08:00:00.000Z"
};

describe("PopupsTable", () => {
  it("renders selection, bilingual identity, lifecycle, targeting, delay, and date without obsolete priority", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PopupsTable
          busyIds={new Set()}
          canPublish
          canWrite
          isLoading={false}
          onAction={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onSelectionChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          popups={[popup]}
          selectedIds={new Set([popup.id])}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("National Day");
    expect(markup).toContain("حملة اليوم الوطني");
    expect(markup).toContain("Active");
    expect(markup).toContain("Offer");
    expect(markup).toContain("3 selected pages");
    expect(markup).toContain("3 seconds");
    expect(markup).not.toContain(">Priority<");
    expect(markup).toContain("28 Sept 2026");
    expect(markup).toContain('aria-label="Select row 1"');
    expect(markup).toContain('href="/popups/popup-1"');
  });

  it("localizes Arabic identity order, lifecycle, counts, delay, and row actions", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PopupsTable
          busyIds={new Set()}
          canPublish
          canWrite
          isLoading={false}
          onAction={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onSelectionChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          popups={[popup]}
          selectedIds={new Set([popup.id])}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain(">النافذة المنبثقة<");
    expect(markup).toContain('<strong lang="ar">حملة اليوم الوطني</strong>');
    expect(markup).toContain(">نشط<");
    expect(markup).toContain("٣ صفحات محددة");
    expect(markup).toContain("٣ ثوانٍ");
    expect(markup).toContain('aria-label="تعديل النافذة: حملة اليوم الوطني"');
    expect(markup).toContain('aria-label="مزيد من الإجراءات للنافذة: حملة اليوم الوطني"');
  });

  it("builds permission-aware actions for active and never-activated draft campaigns", () => {
    const activeActions = buildPopupActions(popup, { canPublish: true, canWrite: true });
    expect(activeActions.map((item) => item.kind)).toEqual([
      "preview",
      "edit",
      "duplicate",
      "deactivate",
      "reset",
      "archive"
    ]);
    expect(activeActions.find((item) => item.kind === "duplicate")?.href).toBeUndefined();
    expect(
      buildPopupActions(
        { ...popup, status: "DRAFT", activatedAt: null },
        { canPublish: false, canWrite: true }
      ).map((item) => item.kind)
    ).toEqual(["preview", "edit", "duplicate", "reset", "archive", "delete"]);
    expect(
      buildPopupActions(popup, { canPublish: false, canWrite: false }).map((item) => item.kind)
    ).toEqual(["preview"]);
    expect(
      buildPopupActions({ ...popup, status: "ARCHIVED" }, { canPublish: true, canWrite: true }).map(
        (item) => item.kind
      )
    ).toEqual(["preview", "edit", "duplicate", "activate", "reset", "delete"]);
  });
});
