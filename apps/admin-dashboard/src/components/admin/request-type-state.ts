import type { AdminLocale } from "../../i18n/admin-locale";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { RequestType } from "../../lib/types";
import type { AdminTableSort } from "../data-table/admin-data-table";
import { requestTypeLabel, type RequestTypeForm } from "./forms-manager-helpers";

export const maxDisplayOrder = 2_147_483_647;
export const maxKeyLength = 80;
export const maxNameLength = 160;
export const initialFilters = { query: "", status: "" };

export function requestTypeRows(
  items: readonly RequestType[],
  filters: typeof initialFilters,
  sort: AdminTableSort,
  locale: AdminLocale
) {
  const term = filters.query.trim().toLocaleLowerCase(locale);
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const direction = sort.direction === "ascending" ? 1 : -1;
  return items
    .filter((item) => {
      if (filters.status && item.isActive !== (filters.status === "active")) return false;
      return (
        !term ||
        [item.key, item.labelAr, item.labelEn].some((value) =>
          value.toLocaleLowerCase(locale).includes(term)
        )
      );
    })
    .sort((a, b) => {
      switch (sort.columnId) {
        case "name":
          return (
            direction * collator.compare(requestTypeLabel(a, locale), requestTypeLabel(b, locale))
          );
        case "key":
          return direction * collator.compare(a.key, b.key);
        case "status":
          return direction * (Number(b.isActive) - Number(a.isActive));
        default:
          return direction * (a.ordering - b.ordering);
      }
    });
}

export function activationLock(item: RequestType, items: readonly RequestType[]) {
  if (!item.isActive) return null;
  if (item.key === "pricing_quote") return "forms.requestTypes.protected.pricing";
  const otherActive = items.some(
    (other) => other.id !== item.id && other.isActive && other.key !== "pricing_quote"
  );
  return otherActive ? null : "forms.requestTypes.protected.last";
}

export function requestTypeFieldErrors(
  form: RequestTypeForm,
  items: readonly RequestType[],
  editing: boolean
) {
  const errors: Partial<Record<keyof RequestTypeForm, AdminMessageKey>> = {};
  const key = form.key.trim();
  if (!editing) {
    if (key.length > maxKeyLength || !/^[a-z0-9][a-z0-9_-]*$/u.test(key))
      errors.key = "forms.requestTypes.validation.key";
    else if (items.some((item) => item.key === key))
      errors.key = "forms.requestTypes.validation.duplicate";
  }
  if (!form.labelAr.trim()) errors.labelAr = "forms.requestTypes.validation.label";
  if (!form.labelEn.trim()) errors.labelEn = "forms.requestTypes.validation.label";
  if (form.labelAr.trim().length > maxNameLength)
    errors.labelAr = "forms.requestTypes.validation.length";
  if (form.labelEn.trim().length > maxNameLength)
    errors.labelEn = "forms.requestTypes.validation.length";
  if (!/^\d+$/u.test(form.ordering) || Number(form.ordering) > maxDisplayOrder) {
    errors.ordering = "forms.requestTypes.validation.order";
  }
  return errors;
}

export function requestTypeConflict(body: unknown) {
  if (!body || typeof body !== "object" || !("code" in body)) return null;
  switch (body.code) {
    case "REQUEST_TYPE_KEY_TAKEN":
      return "forms.requestTypes.validation.duplicate";
    case "REQUEST_TYPE_STALE":
      return "forms.requestTypes.errors.stale";
    case "REQUEST_TYPE_LINKED":
      return "forms.requestTypes.errors.linked";
    case "REQUEST_TYPE_RESERVED":
      return "forms.requestTypes.protected.pricing";
    default:
      return null;
  }
}

export function requestTypePayload(form: RequestTypeForm) {
  return {
    key: form.key.trim(),
    labelAr: form.labelAr.trim(),
    labelEn: form.labelEn.trim(),
    ordering: Number(form.ordering)
  };
}
