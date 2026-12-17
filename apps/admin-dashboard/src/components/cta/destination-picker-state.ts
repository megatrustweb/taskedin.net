import {
  publicCtaExternalLinkKeySchema,
  publicCtaPageIdSchema,
  sanitizePublicCtaInternalUrl,
  sanitizePublicHttpUrl
} from "@taskedin/shared-types-validation";
import type { AdminMessageKey } from "../../i18n/messages/catalog";

export interface CtaFieldBindings {
  externalLinkKey: string;
  link: string;
  pageId: string;
}

export type DestinationSelection =
  | { kind: "none" }
  | { kind: "page" | "path" | "external"; value: string };

export type DestinationState =
  | { kind: "none" }
  | { kind: "page" | "path" | "external"; value: string }
  | { kind: "legacy" | "invalid" | "conflict"; warningKey: AdminMessageKey };

function normalizedFields(fields: Partial<CtaFieldBindings>): CtaFieldBindings {
  return {
    externalLinkKey: fields.externalLinkKey?.trim() ?? "",
    link: fields.link?.trim() ?? "",
    pageId: fields.pageId?.trim() ?? ""
  };
}

export function inferDestinationState(
  fields: Partial<CtaFieldBindings>,
  options: { allowDirectHttp?: boolean } = {}
): DestinationState {
  const normalized = normalizedFields(fields);
  const configuredCount = [normalized.pageId, normalized.link, normalized.externalLinkKey].filter(
    Boolean
  ).length;

  if (configuredCount > 1) {
    return {
      kind: "conflict",
      warningKey: "common.cta.warning.conflict"
    };
  }

  if (normalized.pageId) {
    return publicCtaPageIdSchema.safeParse(normalized.pageId).success
      ? { kind: "page", value: normalized.pageId }
      : {
          kind: "invalid",
          warningKey: "common.cta.warning.unsafe"
        };
  }

  if (normalized.link) {
    if (sanitizePublicCtaInternalUrl(normalized.link)) {
      return { kind: "path", value: normalized.link };
    }
    if (sanitizePublicHttpUrl(normalized.link)) {
      if (options.allowDirectHttp) return { kind: "path", value: normalized.link };
      return {
        kind: "legacy",
        warningKey: "common.cta.warning.legacyExternal"
      };
    }
    return {
      kind: "invalid",
      warningKey: "common.cta.warning.unsafe"
    };
  }

  if (normalized.externalLinkKey) {
    return publicCtaExternalLinkKeySchema.safeParse(normalized.externalLinkKey).success
      ? { kind: "external", value: normalized.externalLinkKey }
      : {
          kind: "invalid",
          warningKey: "common.cta.warning.unsafe"
        };
  }

  return { kind: "none" };
}

export function selectDestination(
  _current: CtaFieldBindings,
  selection: DestinationSelection
): CtaFieldBindings {
  return {
    externalLinkKey: selection.kind === "external" ? selection.value.trim() : "",
    link: selection.kind === "path" ? selection.value.trim() : "",
    pageId: selection.kind === "page" ? selection.value.trim() : ""
  };
}
