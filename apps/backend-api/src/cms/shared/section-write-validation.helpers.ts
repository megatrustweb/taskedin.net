import { publicCtaDestinationFieldsSchema } from "@taskedin/shared-types-validation";

import { safeSectionValidationException } from "./section-validation-error.js";

type ManagedSectionCtaPosition = "primary" | "secondary";
type ManagedRepeatedDestinationPrefix = "cta" | "action";

function managedSectionCtaPositions(
  rendererKey: string,
  preset: string
): readonly ManagedSectionCtaPosition[] {
  if (rendererKey === "feature_listing") {
    return preset === "capabilityColumns" || preset === "useCasesSlider" ? ["primary"] : [];
  }

  switch (rendererKey) {
    case "hero":
    case "inner_hero":
    case "feature_detail_hero":
    case "benefits":
    case "cta_banner":
      return ["primary", "secondary"];
    case "pricing_teaser":
    case "status_message":
      return ["primary"];
    default:
      return [];
  }
}

export function validateManagedSectionCtas(
  rendererKey: string,
  preset: string,
  config: Record<string, unknown>
): void {
  for (const position of managedSectionCtaPositions(rendererKey, preset)) {
    const prefix = `${position}Cta`;
    const values = {
      pageId: config[`${prefix}PageId`],
      link: config[`${prefix}Link`],
      externalLinkKey: config[`${prefix}ExternalLinkKey`]
    };
    const configuredEntries = Object.entries(values).filter(([, value]) => value !== undefined);
    if (configuredEntries.length === 0) continue;

    const parsed = publicCtaDestinationFieldsSchema.safeParse(
      Object.fromEntries(configuredEntries)
    );
    const hasLegacyPrimaryDestination =
      position === "primary" &&
      [config.link, config.url].some(
        (value) => typeof value === "string" && value.trim().length > 0
      );
    if (!parsed.success || hasLegacyPrimaryDestination) {
      throw safeSectionValidationException("SECTION_CONFIG_VALIDATION_FAILED", [
        { code: "INVALID", path: `config.${prefix}PageId` }
      ]);
    }
  }
}

function validateManagedRepeatedDestination(
  item: Record<string, unknown>,
  prefix: ManagedRepeatedDestinationPrefix,
  path: string
): void {
  const pageIdKey = `${prefix}PageId`;
  const linkKey = prefix === "cta" ? "link" : "actionLink";
  const externalLinkKey = prefix === "cta" ? "externalLinkKey" : "actionExternalLinkKey";
  const pageId = item[pageIdKey];
  const link = item[linkKey];
  const externalLink = item[externalLinkKey];
  const hasManagedKey = [pageIdKey, linkKey, externalLinkKey].some((key) => key in item);
  if (!hasManagedKey) return;

  const legacyAbsoluteLink =
    pageId === undefined &&
    externalLink === undefined &&
    typeof link === "string" &&
    /^https?:\/\//i.test(link.trim());
  if (legacyAbsoluteLink) return;

  const entries = Object.entries({ pageId, link, externalLinkKey: externalLink }).filter(
    ([, value]) => value !== undefined && value !== null && value !== ""
  );
  if (entries.length === 0) return;
  if (!publicCtaDestinationFieldsSchema.safeParse(Object.fromEntries(entries)).success) {
    throw safeSectionValidationException("SECTION_CONTENT_VALIDATION_FAILED", [
      { code: "INVALID", path }
    ]);
  }
}

function managedRepeatedItems(
  content: Record<string, unknown>,
  collectionKey: "benefits" | "cards" | "cards_grid",
  locale: "contentAr" | "contentEn"
): Record<string, unknown>[] {
  const input = content[collectionKey];
  if (input === undefined) return [];
  if (
    !Array.isArray(input) ||
    input.some((item) => typeof item !== "object" || item === null || Array.isArray(item))
  ) {
    throw safeSectionValidationException("SECTION_CONTENT_VALIDATION_FAILED", [
      { code: "INVALID_TYPE", path: `${locale}.${collectionKey}` }
    ]);
  }
  return input as Record<string, unknown>[];
}

export function validateAndCompareManagedRepeatedItems(
  contentAr: Record<string, unknown>,
  contentEn: Record<string, unknown>,
  options: {
    collectionKey: "benefits" | "cards" | "cards_grid";
    prefix: ManagedRepeatedDestinationPrefix;
    sharedKeys: readonly string[];
  }
): void {
  const arabic = managedRepeatedItems(contentAr, options.collectionKey, "contentAr");
  const english = managedRepeatedItems(contentEn, options.collectionKey, "contentEn");
  arabic.forEach((item, index) =>
    validateManagedRepeatedDestination(
      item,
      options.prefix,
      `contentAr.${options.collectionKey}.${index}.${options.prefix}`
    )
  );
  english.forEach((item, index) =>
    validateManagedRepeatedDestination(
      item,
      options.prefix,
      `contentEn.${options.collectionKey}.${index}.${options.prefix}`
    )
  );
  const sharedFields = (items: readonly Record<string, unknown>[]) =>
    items.map((item) =>
      Object.fromEntries(options.sharedKeys.map((key) => [key, item[key] ?? ""]))
    );
  if (JSON.stringify(sharedFields(arabic)) !== JSON.stringify(sharedFields(english))) {
    throw safeSectionValidationException("SECTION_CONTENT_VALIDATION_FAILED", [
      {
        code: "LOCALIZED_STRUCTURE_MISMATCH",
        path: `contentAr.${options.collectionKey}`
      }
    ]);
  }
}
