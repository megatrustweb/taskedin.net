import { describe, expect, it } from "vitest";
import type { FormSubmission } from "../../lib/types";
import {
  inboxFilterOptions,
  initialQuery,
  queryInbox,
  reconcileInboxQuery
} from "./request-inbox-query";

const submission: FormSubmission = {
  id: "a10",
  email: "one@example.invalid",
  fullName: "فريق الدعم",
  requestType: {
    id: "support",
    key: "support",
    labelEn: "Support",
    labelAr: "دعم",
    isActive: false,
    ordering: 0
  },
  odooSyncStatus: "FAILED",
  status: "NEW",
  createdAt: "2026-12-12T01:20:00.000Z"
};

const items: FormSubmission[] = [
  submission,
  {
    ...submission,
    id: "a2",
    fullName: "Customer 2",
    requestType: null,
    status: "IN_PROGRESS",
    odooSyncStatus: "PENDING",
    createdAt: "2026-12-14T11:12:50.000Z"
  },
  { ...submission, id: "a3", fullName: "Customer 10", status: "RESOLVED" }
];

describe("service request inbox", () => {
  it("clears vanished filter options on refresh without discarding valid criteria", () => {
    const active = {
      ...initialQuery,
      typeId: submission.requestType!.id,
      search: "support",
      sync: "PENDING",
      page: 3
    };
    expect(reconcileInboxQuery(items, active)).toBe(active);
    expect(reconcileInboxQuery([submission], active)).toEqual({ ...active, sync: "", page: 1 });
    expect(reconcileInboxQuery([], active)).toEqual({ ...active, sync: "", typeId: "", page: 1 });
  });
  it("filters by workflow, Odoo and historical request type independently of display locale", () => {
    expect(inboxFilterOptions(items, "ar")).toEqual({
      types: [submission.requestType],
      sync: ["FAILED", "PENDING"]
    });
    for (const search of ["  ONE@EXAMPLE ", "دعم", "Support", "a10", "فريق"]) {
      const result = queryInbox(
        items,
        { ...initialQuery, search, status: "NEW", typeId: "support", sync: "FAILED" },
        "ar"
      );
      expect(result.items).toEqual([submission]);
    }
    expect(
      queryInbox(items, { ...initialQuery, search: "دعم", sync: "PENDING" }, "en").items
    ).toEqual([]);
  });

  it("sorts before paging, uses numeric labels and leaves the original submissions intact", () => {
    expect(queryInbox(items, initialQuery, "ar").items[0]?.id).toBe("a2");
    const result = queryInbox(
      items.slice(1),
      {
        ...initialQuery,
        sort: { columnId: "fullName", direction: "ascending" },
        pageSize: 1,
        page: 2
      },
      "en"
    );
    expect(result.items[0]?.id).toBe("a3");
    expect(result.pagination.hasPreviousPage).toBe(true);
    expect(items.map(({ id }) => id)).toEqual(["a10", "a2", "a3"]);
  });

  it("clamps pagination after the last visible request leaves a filtered page", () => {
    const query = { ...initialQuery, status: "NEW" as const, pageSize: 1, page: 2 };
    expect(queryInbox(items, query, "en").pagination.page).toBe(1);
    expect(queryInbox([], query, "ar").pagination).toEqual({
      page: 1,
      pageSize: 1,
      totalItems: 0,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false
    });
  });
});
