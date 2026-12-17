import { BadRequestException } from "@nestjs/common";
import {
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "@taskedin/shared-types-validation";

export function assertNavigationParent(
  rows: { id: string; parentId: string | null }[],
  id: string | null,
  parentId: string | null
) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const seen = new Set<string>(id ? [id] : []);
  let current = parentId;
  while (current) {
    if (seen.has(current)) throw new BadRequestException("Navigation cannot contain a cycle.");
    seen.add(current);
    const parent = byId.get(current);
    if (!parent) throw new BadRequestException("Navigation parent not found.");
    current = parent.parentId;
  }
}

export function assertNavigationDestination(value: {
  pageId?: string | null;
  externalLinkId?: string | null;
  url?: string | null;
}) {
  // Existing page references may retain a safe legacy URL fallback. Never erase it on an unrelated edit.
  if (
    (!value.pageId && !value.externalLinkId && !value.url) ||
    (value.pageId && value.externalLinkId)
  ) {
    throw new BadRequestException("Select one navigation destination.");
  }
  if (value.url && !sanitizePublicInternalUrl(value.url) && !sanitizePublicHttpUrl(value.url)) {
    throw new BadRequestException("Navigation URL is unsafe.");
  }
}
