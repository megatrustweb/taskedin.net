import type { PublicCtaRoute } from "@taskedin/shared-types-validation";
import {
  sanitizePublicCtaInternalUrl,
  sanitizePublicHttpUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";

import { localizedCataloguePath, localizedInternalPath, pagePathById } from "./i18n";
import type { DefaultLanguage, PublicExternalLink, SupportedLanguage } from "./types";

export type ResolvedPublicCtaDestination = {
  externalLinkKey?: string;
  href: string;
  kind: "internal" | "external";
  newTab: boolean;
};

export type PublicCtaResolutionInput = {
  defaultLanguage: DefaultLanguage;
  externalLinkKey?: string | null;
  externalLinks: readonly PublicExternalLink[];
  language: SupportedLanguage;
  legacyNewTab?: boolean;
  link?: string | null;
  pageId?: string | null;
  routeCatalogue: readonly PublicCtaRoute[];
};

function isVisible(link: PublicExternalLink, language: SupportedLanguage): boolean {
  return (
    link.isActive !== false &&
    (language === "ar" ? link.visibleInAr !== false : link.visibleInEn !== false)
  );
}

function resolveManagedExternal(
  input: PublicCtaResolutionInput
): ResolvedPublicCtaDestination | null {
  if (!input.externalLinkKey) return null;
  const link = input.externalLinks.find(
    (candidate) => candidate.key === input.externalLinkKey && isVisible(candidate, input.language)
  );
  const href = sanitizePublicHttpUrl(link?.url);
  if (!link || !href) return null;

  return {
    externalLinkKey: link.key,
    href,
    kind: "external",
    newTab: link.openInNewTab === true
  };
}

export function resolvePublicCtaDestination(
  input: PublicCtaResolutionInput
): ResolvedPublicCtaDestination | null {
  if (input.pageId) {
    const href = pagePathById(
      input.pageId,
      input.routeCatalogue,
      input.language,
      input.defaultLanguage
    );
    if (href) return { href, kind: "internal", newTab: false };
  }

  const internal = sanitizePublicCtaInternalUrl(input.link);
  if (internal) {
    const href = internal.startsWith("#")
      ? internal
      : localizedInternalPath(
          localizedCataloguePath(
            internal,
            input.routeCatalogue,
            input.language,
            input.defaultLanguage
          ),
          input.language,
          input.defaultLanguage
        );
    return { href, kind: "internal", newTab: false };
  }

  const legacyExternal = sanitizePublicHttpUrl(input.link);
  if (legacyExternal) {
    return {
      href: legacyExternal,
      kind: "external",
      newTab: input.legacyNewTab === true
    };
  }

  return resolveManagedExternal(input);
}
