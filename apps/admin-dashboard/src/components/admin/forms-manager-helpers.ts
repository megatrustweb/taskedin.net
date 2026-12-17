import type { AdminLocale } from "../../i18n/admin-locale";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { RequestStatus } from "../../lib/types";

export type RequestStatusFilter = "ALL" | RequestStatus;

export function filterRequestsByStatus<T extends { status: RequestStatus }>(
  items: readonly T[],
  status: RequestStatusFilter
) {
  return status === "ALL" ? [...items] : items.filter((item) => item.status === status);
}

export function requestTypeLabel(
  type: Readonly<{ labelAr: string; labelEn: string }>,
  locale: AdminLocale
) {
  return locale === "ar" ? type.labelAr || type.labelEn : type.labelEn || type.labelAr;
}

export interface RequestTypeForm {
  key: string;
  labelAr: string;
  labelEn: string;
  ordering: string;
}

export function requestTypeValidationKey(form: RequestTypeForm): AdminMessageKey | null {
  if (!form.key.trim() || !form.labelAr.trim() || !form.labelEn.trim()) {
    return "forms.requestTypes.validation.identity";
  }
  const ordering = Number(form.ordering);
  if (!Number.isFinite(ordering) || ordering < 0) {
    return "forms.requestTypes.validation.ordering";
  }
  return null;
}
