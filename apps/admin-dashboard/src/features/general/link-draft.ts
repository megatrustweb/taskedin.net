import { managedLinkSchema, type managedLinkTypes } from "@taskedin/shared-types-validation";
import type { ExternalLink } from "../../lib/types";
import type { AdminTableSort } from "../../components/data-table/admin-data-table";

export const linkTypes = {
  FREE_TRIAL: "freeTrial",
  SUBSCRIPTION: "subscription",
  APP_SUPPORT_FORM: "appSupportForm",
  GOOGLE_PLAY: "googlePlay",
  APP_STORE: "appStore",
  OUR_PLATFORMS: "ourPlatforms",
  SOCIAL: "social",
  OTHER: "other"
} as const satisfies Record<(typeof managedLinkTypes)[number], string>;
export const statuses = ["ACTIVE", "DRAFT", "ARCHIVED"] as const;

export function filteredLinks(
  data: readonly ExternalLink[],
  {
    search,
    type,
    status,
    sort,
    locale,
    label,
    typeName
  }: {
    search: string;
    type: string;
    status: string;
    sort: AdminTableSort;
    locale: string;
    label: (item: ExternalLink) => string;
    typeName: (type: string) => string;
  }
) {
  const term = search.trim().toLocaleLowerCase(locale);
  const order = (item: ExternalLink) =>
    sort.columnId === "name"
      ? label(item)
      : sort.columnId === "type"
        ? typeName(item.type)
        : sort.columnId === "status"
          ? item.status
          : item.key;
  const compare = new Intl.Collator(locale, { numeric: true });
  return data
    .filter(
      (item) =>
        (!type || item.type === type) &&
        (!status || item.status === status) &&
        [item.labelAr, item.labelEn, item.key, item.url, typeName(item.type)]
          .join(" ")
          .toLocaleLowerCase(locale)
          .includes(term)
    )
    .sort(
      (a, b) => compare.compare(order(a), order(b)) * (sort.direction === "ascending" ? 1 : -1)
    );
}
export type LinkRequest =
  | { mode: "edit" | "archive"; item: ExternalLink }
  | { mode: "create"; item?: never };
export type LinkValues = Pick<
  ExternalLink,
  | "type"
  | "key"
  | "url"
  | "labelEn"
  | "labelAr"
  | "status"
  | "visibleInAr"
  | "visibleInEn"
  | "openInNewTab"
>;

export function initialLink(request: LinkRequest): LinkValues {
  const link = request.item;
  return {
    key: link?.key ?? "",
    type: link?.type ?? "OTHER",
    labelAr: link?.labelAr ?? "",
    labelEn: link?.labelEn ?? "",
    url: link?.url ?? "",
    status: request.mode === "archive" ? "ARCHIVED" : (link?.status ?? "DRAFT"),
    visibleInAr: link?.visibleInAr ?? true,
    visibleInEn: link?.visibleInEn ?? true,
    openInNewTab: link?.openInNewTab ?? true
  };
}

export function linkPatch(values: LinkValues, item?: ExternalLink) {
  const result = managedLinkSchema.safeParse({
    ...values,
    key: values.key.trim(),
    url: values.url?.trim() || null
  });
  if (!result.success || (item && result.data.key !== item.key)) return;
  return { ...result.data, ...(item && { expectedUpdatedAt: item.updatedAt }) };
}
