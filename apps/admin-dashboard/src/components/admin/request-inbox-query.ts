import type { AdminLocale } from "../../i18n/admin-locale";
import type { FormSubmission, PaginatedResponse, RequestType } from "../../lib/types";
import type { AdminTableSort } from "../data-table/admin-data-table";
import {
  filterRequestsByStatus,
  requestTypeLabel,
  type RequestStatusFilter
} from "./forms-manager-helpers";

export interface InboxQuery {
  search: string;
  typeId: string;
  status: RequestStatusFilter;
  sync: string;
  sort: AdminTableSort;
  page: number;
  pageSize: number;
}

export const initialQuery: InboxQuery = {
  search: "",
  typeId: "",
  status: "ALL",
  sync: "",
  sort: { columnId: "createdAt", direction: "descending" },
  page: 1,
  pageSize: 10
};

export function inboxFilterOptions(items: readonly FormSubmission[], locale: AdminLocale) {
  const types = new Map<string, RequestType>();
  const sync = new Set<string>();
  for (const { requestType, odooSyncStatus } of items) {
    if (requestType) types.set(requestType.id, requestType);
    sync.add(odooSyncStatus);
  }
  return {
    types: Array.from(types.values()).sort((a, b) =>
      requestTypeLabel(a, locale).localeCompare(requestTypeLabel(b, locale), locale)
    ),
    sync: Array.from(sync).sort()
  };
}

export function reconcileInboxQuery(
  items: readonly FormSubmission[],
  query: InboxQuery
): InboxQuery {
  const typeId =
    query.typeId && items.some((item) => item.requestType?.id === query.typeId) ? query.typeId : "";
  const sync =
    query.sync && items.some((item) => item.odooSyncStatus === query.sync) ? query.sync : "";
  return typeId === query.typeId && sync === query.sync
    ? query
    : { ...query, typeId, sync, page: 1 };
}

function matchesSearch(item: FormSubmission, search: string) {
  return [
    item.id,
    item.fullName,
    item.email,
    item.phone,
    item.companyName,
    item.country,
    item.city,
    item.requestType?.labelAr,
    item.requestType?.labelEn
  ].some((field) => field?.toLowerCase().includes(search));
}

function valueForSort(item: FormSubmission, columnId: string, locale: AdminLocale) {
  switch (columnId) {
    case "fullName":
      return item.fullName;
    case "companyName":
      return item.companyName ?? "";
    case "requestType":
      return item.requestType ? requestTypeLabel(item.requestType, locale) : "";
    case "status":
      return item.status;
    case "odooSyncStatus":
      return item.odooSyncStatus;
    default:
      return item.createdAt;
  }
}

export function queryInbox(
  items: readonly FormSubmission[],
  query: InboxQuery,
  locale: AdminLocale
): PaginatedResponse<FormSubmission> {
  const { status, typeId, sync, sort, pageSize } = query;
  const search = query.search.trim().toLowerCase();
  const filtered = filterRequestsByStatus(items, status).filter(
    (item) =>
      (!typeId || item.requestType?.id === typeId) &&
      (!sync || item.odooSyncStatus === sync) &&
      (!search || matchesSearch(item, search))
  );
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const factor = sort.direction === "ascending" ? 1 : -1;
  filtered.sort(
    (a, b) =>
      factor *
      collator.compare(
        valueForSort(a, sort.columnId, locale),
        valueForSort(b, sort.columnId, locale)
      )
  );
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(query.page, totalPages);
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages
    }
  };
}
