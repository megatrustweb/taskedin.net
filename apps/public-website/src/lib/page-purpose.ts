import type { PagePurpose } from "@taskedin/shared-types-validation";

export function hasPagePurpose<T extends { purpose?: PagePurpose | null }>(
  page: T,
  purpose: PagePurpose
): boolean {
  return page.purpose === purpose;
}

export function isIndexablePublicPurpose(purpose: PagePurpose): boolean {
  return purpose !== "NOT_FOUND";
}
